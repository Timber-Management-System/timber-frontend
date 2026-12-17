'use client';

import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';
import { Icon } from '@/shared/components/ui/Icon';
import { addDays, companyToday } from '@/shared/lib/dates';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createTransportPermit, transportErrorCode, updateTransportPermit } from '../api/transport-permit.api';
import {
  DRAFT_FIELDS,
  firstStepWithError,
  STEP_FIELDS,
  toTransportPermitInput,
  validateTransportPermit,
  type FieldErrors,
} from '../schemas/transport-permit.schema';
import type {
  ParentFellingPermitOption,
  PermitScope,
  TransportFormOptions,
  TransportPermit,
  TransportPermitFormValues,
} from '../types/transport-permit.types';

import styles from './TransportPermitsPage.module.css';

const FORM_ID = 'fr08-transport-permit-form';
const LAST_STEP = STEP_FIELDS.length - 1;

export interface SavedInfo {
  created: boolean;
  draft: boolean;
}

const NO_PARENT: ParentFellingPermitOption = {
  value: '',
  label: '',
  siteName: '',
  species: '',
  totalQuotaM3: 0,
  remainingQuotaM3: 0,
};

export function RecordTransportPermitDialog({
  permit,
  actorName,
  canIssue = false,
  options,
  nextPermitNumber,
  nextDeliveryNoteNumber,
  onClose,
  onSaved,
}: {
  permit?: TransportPermit;
  /** Signed-in user, written to the permit's history. */
  actorName: string;
  /** Approvers may issue the permit straight away instead of sending it for approval. */
  canIssue?: boolean;
  /** Parent felling permits and the logs still at the site (from the server). */
  options: TransportFormOptions;
  nextPermitNumber: string;
  nextDeliveryNoteNumber: string;
  onClose: () => void;
  onSaved: (saved: TransportPermit, info: SavedInfo) => void;
}) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const today = companyToday();

  const [step, setStep] = useState(0);
  const [values, setValues] = useState<TransportPermitFormValues>({
    permitId: permit?.permitId ?? nextPermitNumber,
    scope: permit?.scope ?? 'PER_TRIP',
    parentFellingPermit: permit?.parentFellingPermit ?? options.parentPermits[0]?.value ?? '',
    tripOrConsignmentRef: permit?.tripOrConsignmentRef ?? '',
    deliveryNoteRef: permit?.deliveryNoteRef ?? nextDeliveryNoteNumber,
    scheduledTripsCount: String(permit?.scheduledTripsCount ?? 3),
    volumeM3: permit?.volumeM3 ? String(permit.volumeM3) : '',
    selectedLogIds: permit?.selectedLogIds ?? [],
    documentName: permit?.documentName ?? '',
    vehicleAndRoute: permit?.vehicleAndRoute ?? '',
    driverName: permit?.driverName ?? '',
    expiryDate: permit?.expiryDate ?? addDays(today, 7),
    issueImmediately: false,
  });
  const [errors, setErrors] = useState<FieldErrors<TransportPermitFormValues>>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState<'draft' | 'final' | null>(null);

  const isDraft = !permit || permit.status === 'DRAFT';
  const steps = [t('transportPermit.form.step1'), t('transportPermit.form.step2'), t('transportPermit.form.step3')];

  const allLogs = useMemo(() => {
    const own = (permit?.logs ?? []).filter((l) => !options.logs.some((o) => o.logId === l.logId));
    return [...options.logs, ...own];
  }, [options.logs, permit?.logs]);

  const selectedParentPermit = useMemo(
    () =>
      options.parentPermits.find((p) => p.value === values.parentFellingPermit) ??
      options.parentPermits[0] ??
      NO_PARENT,
    [options.parentPermits, values.parentFellingPermit],
  );

  const availableLogsForParent = useMemo(
    () => allLogs.filter((l) => l.parentPermitId === values.parentFellingPermit),
    [allLogs, values.parentFellingPermit],
  );

  const typedVolumeNum = Number(values.volumeM3.replace(/m³|m3/gi, '').trim()) || 0;
  const quotaPercentage = Math.min(
    100,
    Math.round(
      ((selectedParentPermit.totalQuotaM3 - selectedParentPermit.remainingQuotaM3 + typedVolumeNum) /
        Math.max(selectedParentPermit.totalQuotaM3, 0.001)) *
        100,
    ),
  );
  const quotaOverLimit = typedVolumeNum > selectedParentPermit.remainingQuotaM3;

  const setField = (field: keyof TransportPermitFormValues) => (e: { target: { value: string } }) => {
    const nextVal = e.target.value;
    setValues((prev) => {
      if (field === 'parentFellingPermit') {
        return { ...prev, parentFellingPermit: nextVal, selectedLogIds: [] };
      }
      return { ...prev, [field]: nextVal };
    });
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (apiError) setApiError('');
  };

  const setScope = (scope: PermitScope) => setValues((prev) => ({ ...prev, scope }));
  const err = (field: keyof TransportPermitFormValues) =>
    errors[field]
      ? t(errors[field]!, {
          n: selectedParentPermit.remainingQuotaM3.toFixed(1),
          permit: selectedParentPermit.value,
        })
      : undefined;

  function toggleQrLog(logId: string, logVol: number) {
    setValues((prev) => {
      const exists = prev.selectedLogIds.includes(logId);
      const nextLogs = exists ? prev.selectedLogIds.filter((id) => id !== logId) : [...prev.selectedLogIds, logId];

      const totalSelectedVol = allLogs
        .filter((l) => nextLogs.includes(l.logId))
        .reduce((sum, l) => sum + l.volumeM3, 0);

      return {
        ...prev,
        selectedLogIds: nextLogs,
        volumeM3:
          nextLogs.length > 0
            ? totalSelectedVol.toFixed(1)
            : exists && prev.volumeM3 === logVol.toFixed(1)
              ? ''
              : prev.volumeM3,
      };
    });
    if (errors.volumeM3) setErrors((prev) => ({ ...prev, volumeM3: undefined }));
  }

  function handleSelectAllLogs() {
    const allIds = availableLogsForParent.map((l) => l.logId);
    const totalVol = availableLogsForParent.reduce((sum, l) => sum + l.volumeM3, 0);
    setValues((prev) => ({
      ...prev,
      selectedLogIds: allIds,
      volumeM3: totalVol.toFixed(1),
    }));
    if (errors.volumeM3) setErrors((prev) => ({ ...prev, volumeM3: undefined }));
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      setValues((prev) => ({ ...prev, documentName: file.name }));
    }
  }

  function removeFile() {
    setValues((prev) => ({ ...prev, documentName: '' }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function next() {
    const found = validateTransportPermit(values, STEP_FIELDS[step], selectedParentPermit.remainingQuotaM3, today);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  }

  async function save(draft: boolean) {
    const found = validateTransportPermit(
      values,
      draft ? DRAFT_FIELDS : undefined,
      draft ? undefined : selectedParentPermit.remainingQuotaM3,
      draft ? undefined : today,
    );
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }

    setSaving(draft ? 'draft' : 'final');
    setApiError('');
    try {
      const input = toTransportPermitInput({ ...values, issueImmediately: canIssue && values.issueImmediately });
      const result = permit
        ? await updateTransportPermit(permit.id, input, { draft }, actorName)
        : await createTransportPermit(input, { draft }, actorName);
      onSaved(result, { created: !permit, draft });
      onClose();
    } catch (err: unknown) {
      if (transportErrorCode(err) === 'PERMIT_ID_EXISTS') {
        setApiError(t('transportPermit.error.duplicate'));
        setStep(0);
      } else {
        setApiError(t('common.saveError'));
      }
    } finally {
      setSaving(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (step < LAST_STEP) next();
    else void save(false);
  }

  const busy = saving !== null;
  const finalLabel = isDraft
    ? canIssue && values.issueImmediately
      ? t('transportPermit.form.issue')
      : t('transportPermit.form.submit')
    : t('common.saveChanges');

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('transportPermit.title')}
      title={permit ? t('transportPermit.form.editTitle', { ref: permit.permitId }) : t('transportPermit.record')}
      description={t('transportPermit.form.description')}
      subheader={
        <Stepper
          steps={steps}
          current={step}
          label={t('common.progress')}
          completedLabel={t('common.completed')}
          onStepClick={busy ? undefined : setStep}
        />
      }
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <>
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={busy}>
              {t('common.back')}
            </Button>
          )}
          {isDraft && (
            <Button
              variant="secondary"
              onClick={() => void save(true)}
              loading={saving === 'draft'}
              disabled={saving === 'final'}
            >
              {t('common.saveDraft')}
            </Button>
          )}
          <Button type="submit" form={FORM_ID} loading={saving === 'final'} disabled={saving === 'draft'}>
            {step < LAST_STEP ? t('common.continue') : finalLabel}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {apiError && <Callout tone="crit">{apiError}</Callout>}

        {step === 0 && (
          <>
            <FormSection number="01" title={t('transportPermit.form.scopeTitle')} columns={1}>
              <div className={styles.scopeCards} role="radiogroup" aria-label={t('transportPermit.col.scope')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={values.scope === 'PER_TRIP'}
                  className={[styles.scopeCardBtn, values.scope === 'PER_TRIP' && styles.scopeCardBtnActive]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setScope('PER_TRIP')}
                >
                  <Icon name="truck" size={20} />
                  <span className={styles.scopeCardTitle}>{t('transportPermit.scope.PER_TRIP')}</span>
                  <span className={styles.scopeCardDesc}>{t('transportPermit.form.perTripHint')}</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={values.scope === 'PER_CONSIGNMENT'}
                  className={[styles.scopeCardBtn, values.scope === 'PER_CONSIGNMENT' && styles.scopeCardBtnActive]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setScope('PER_CONSIGNMENT')}
                >
                  <Icon name="box" size={20} />
                  <span className={styles.scopeCardTitle}>{t('transportPermit.scope.PER_CONSIGNMENT')}</span>
                  <span className={styles.scopeCardDesc}>{t('transportPermit.form.perBatchHint')}</span>
                </button>
              </div>
            </FormSection>

            <FormSection number="02" title={t('transportPermit.form.refTitle')}>
              <TextField
                label={t('transportPermit.col.permit')}
                value={values.permitId}
                onChange={setField('permitId')}
                error={err('permitId')}
                inputClassName={styles.mono}
                readOnly={Boolean(permit)}
                required
              />

              <SelectField
                label={t('transportPermit.col.parent')}
                options={options.parentPermits.map((p) => ({
                  value: p.value,
                  label: `${p.value} · ${p.siteName} (${p.species})`,
                }))}
                value={values.parentFellingPermit}
                onChange={setField('parentFellingPermit')}
                error={err('parentFellingPermit')}
                required
              />

              <FullWidth>
                <div className={styles.quotaMeterBox}>
                  <div className={styles.quotaMeterHeader}>
                    <span>
                      <strong>{selectedParentPermit.value}</strong> ({selectedParentPermit.siteName} ·{' '}
                      {selectedParentPermit.species})
                    </span>
                    <span className={styles.mono}>
                      {t('transportPermit.form.quotaLeft', {
                        left: selectedParentPermit.remainingQuotaM3.toFixed(1),
                        total: selectedParentPermit.totalQuotaM3.toFixed(1),
                      })}
                    </span>
                  </div>
                  <div className={styles.quotaTrack}>
                    <div
                      className={[styles.quotaFill, quotaOverLimit && styles.quotaFillDanger].filter(Boolean).join(' ')}
                      style={{ width: `${quotaPercentage}%` }}
                    />
                  </div>
                </div>
              </FullWidth>

              <TextField
                label={t(
                  values.scope === 'PER_TRIP' ? 'transportPermit.form.tripRef' : 'transportPermit.form.batchRef',
                )}
                placeholder={values.scope === 'PER_TRIP' ? 'TRP-089' : 'CNS-015'}
                value={values.tripOrConsignmentRef}
                onChange={setField('tripOrConsignmentRef')}
                error={err('tripOrConsignmentRef')}
                inputClassName={styles.mono}
                required
              />

              <TextField
                label={t('transportPermit.col.deliveryNote')}
                value={values.deliveryNoteRef}
                onChange={setField('deliveryNoteRef')}
                error={err('deliveryNoteRef')}
                inputClassName={styles.mono}
                required
              />

              {values.scope === 'PER_CONSIGNMENT' && (
                <FullWidth>
                  <TextField
                    label={t('transportPermit.form.trips')}
                    type="number"
                    min={2}
                    max={25}
                    value={values.scheduledTripsCount}
                    onChange={setField('scheduledTripsCount')}
                    error={err('scheduledTripsCount')}
                    hint={t('transportPermit.form.tripsHint')}
                    inputClassName={styles.mono}
                    required
                  />
                </FullWidth>
              )}
            </FormSection>
          </>
        )}

        {step === 1 && (
          <>
            <FormSection
              number="03"
              title={t('transportPermit.form.logsTitle')}
              description={t('transportPermit.form.logsText')}
              columns={1}
            >
              <div className={styles.qrLogsSelector}>
                <div className={styles.qrLogsHead}>
                  <span className={styles.fieldLabel}>
                    {t('transportPermit.form.logsAvailable', {
                      permit: values.parentFellingPermit,
                      n: values.selectedLogIds.length,
                    })}
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={handleSelectAllLogs}>
                    {t('transportPermit.form.selectAll')}
                  </Button>
                </div>
                <div className={styles.qrLogsGrid}>
                  {availableLogsForParent.map((log) => {
                    const checked = values.selectedLogIds.includes(log.logId);
                    return (
                      <button
                        key={log.logId}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleQrLog(log.logId, log.volumeM3)}
                        className={[styles.qrLogChip, checked && styles.qrLogChipActive].filter(Boolean).join(' ')}
                      >
                        <span className={styles.mono}>{log.logId}</span>
                        <span className={styles.qrLogMeta}>
                          {log.species} · {log.volumeM3.toFixed(1)} m³
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </FormSection>

            <FormSection number="04" title={t('transportPermit.form.detailsTitle')}>
              <TextField
                label={t('transportPermit.col.volume')}
                placeholder="14.2"
                inputMode="decimal"
                value={values.volumeM3}
                onChange={setField('volumeM3')}
                error={err('volumeM3')}
                hint={t('transportPermit.form.volumeHint', {
                  permit: selectedParentPermit.value,
                  n: selectedParentPermit.remainingQuotaM3.toFixed(1),
                })}
                inputClassName={styles.mono}
                required
                autoFocus
              />

              <TextField
                label={t('transportPermit.col.expires')}
                type="date"
                min={today}
                value={values.expiryDate}
                onChange={setField('expiryDate')}
                error={err('expiryDate')}
                required
              />

              <TextField
                label={t('transportPermit.col.vehicle')}
                placeholder="WP LD-2210 (Ratnapura → Mill)"
                value={values.vehicleAndRoute}
                onChange={setField('vehicleAndRoute')}
                error={err('vehicleAndRoute')}
                required
              />

              <TextField
                label={t('transportPermit.form.driver')}
                value={values.driverName}
                onChange={setField('driverName')}
              />

              <FullWidth>
                <div className={styles.uploadGroup}>
                  <span className={styles.fieldLabel}>{t('transportPermit.form.document')}</span>
                  <div className={styles.uploadRow}>
                    <div className={styles.uploadDisplay}>
                      {values.documentName ? (
                        <>
                          <Icon name="file" size={16} />
                          <span className={styles.mono}>{values.documentName}</span>
                          <button
                            type="button"
                            className={styles.removeFile}
                            onClick={removeFile}
                            aria-label={t('transportPermit.form.removeFile', { name: values.documentName })}
                            title={t('transportPermit.form.removeFile', { name: values.documentName })}
                          >
                            <Icon name="close" size={16} />
                          </button>
                        </>
                      ) : (
                        <span className={styles.uploadPlaceholder}>{t('transportPermit.form.documentHint')}</span>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      className={styles.hiddenFileInput}
                      onChange={handleFileChange}
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      leftIcon={<Icon name="download" />}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {values.documentName
                        ? t('transportPermit.form.replaceFile')
                        : t('transportPermit.form.chooseFile')}
                    </Button>
                  </div>
                </div>
              </FullWidth>
            </FormSection>
          </>
        )}

        {step === LAST_STEP && (
          <FormSection
            number="05"
            title={t('transportPermit.form.reviewTitle')}
            description={t('transportPermit.form.reviewText')}
            columns={1}
          >
            <dl className={styles.details}>
              {[
                [t('transportPermit.col.permit'), values.permitId || '-'],
                [
                  t('transportPermit.col.scope'),
                  values.scope === 'PER_CONSIGNMENT'
                    ? `${t('transportPermit.scope.PER_CONSIGNMENT')} · ${t('transportPermit.form.tripsCount', { n: values.scheduledTripsCount })}`
                    : t('transportPermit.scope.PER_TRIP'),
                ],
                [t('transportPermit.col.parent'), values.parentFellingPermit || '-'],
                [t('transportPermit.col.trip'), values.tripOrConsignmentRef || '-'],
                [t('transportPermit.col.deliveryNote'), values.deliveryNoteRef || '-'],
                [t('transportPermit.col.volume'), values.volumeM3 ? `${values.volumeM3} m³` : '-'],
                [
                  t('transportPermit.col.logs'),
                  values.selectedLogIds.length > 0
                    ? `${values.selectedLogIds.join(', ')} (${t('transportPermit.logsCount', { n: values.selectedLogIds.length })})`
                    : t('transportPermit.form.logsAuto'),
                ],
                [t('transportPermit.col.vehicle'), values.vehicleAndRoute || '-'],
                [t('transportPermit.col.driver'), values.driverName || '-'],
                [t('transportPermit.col.expires'), values.expiryDate || '-'],
                [t('transportPermit.col.document'), values.documentName || '-'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            {canIssue && (
              <div className={styles.issueImmediateBox}>
                <Checkbox
                  label={t('transportPermit.form.issueNow')}
                  checked={values.issueImmediately}
                  onChange={(e) => setValues((prev) => ({ ...prev, issueImmediately: e.target.checked }))}
                />
              </div>
            )}
          </FormSection>
        )}
      </form>
    </Dialog>
  );
}
