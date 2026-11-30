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
import { MockApiError } from '@/shared/lib/mock-store';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  AVAILABLE_QR_LOGS,
  createTransportPermit,
  PARENT_FELLING_PERMITS,
  updateTransportPermit,
} from '../api/transport-permit.api';
import {
  DRAFT_FIELDS,
  firstStepWithError,
  STEP_FIELDS,
  toTransportPermitInput,
  validateTransportPermit,
  type FieldErrors,
} from '../schemas/transport-permit.schema';
import type {
  PermitScope,
  TransportPermit,
  TransportPermitFormValues,
} from '../types/transport-permit.types';

import { PERMIT_SCOPE_LABEL } from './status';
import styles from './TransportPermitsPage.module.css';

const FORM_ID = 'fr08-transport-permit-form';
const LAST_STEP = STEP_FIELDS.length - 1;

export interface SavedInfo {
  created: boolean;
  draft: boolean;
}

export function RecordTransportPermitDialog({
  permit,
  nextPermitNumber,
  nextDeliveryNoteNumber,
  onClose,
  onSaved,
}: {
  permit?: TransportPermit;
  nextPermitNumber: string;
  nextDeliveryNoteNumber: string;
  onClose: () => void;
  onSaved: (saved: TransportPermit, info: SavedInfo) => void;
}) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(0);
  const [values, setValues] = useState<TransportPermitFormValues>({
    permitId: permit?.permitId ?? nextPermitNumber,
    scope: permit?.scope ?? 'PER_TRIP',
    parentFellingPermit: permit?.parentFellingPermit ?? 'FP-2026-001',
    tripOrConsignmentRef:
      permit?.tripOrConsignmentRef ?? (permit?.scope === 'PER_CONSIGNMENT' ? 'CNS-015' : 'TRP-089'),
    deliveryNoteRef: permit?.deliveryNoteRef ?? nextDeliveryNoteNumber,
    scheduledTripsCount: String(permit?.scheduledTripsCount ?? 3),
    volumeM3: permit?.volumeM3 ? String(permit.volumeM3) : '',
    selectedLogIds: permit?.selectedLogIds ?? [],
    documentName: permit?.documentName ?? '',
    vehicleAndRoute: permit?.vehicleAndRoute ?? '',
    driverName: permit?.driverName ?? '',
    expiryDate: permit?.expiryDate ?? '2026-12-15',
    issueImmediately: false,
  });
  const [errors, setErrors] = useState<FieldErrors<TransportPermitFormValues>>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState<'draft' | 'final' | null>(null);

  const isDraft = !permit || permit.status === 'DRAFT';
  const steps = ['Information', 'Details & QR Logs', 'Review'];

  const selectedParentPermit = useMemo(
    () =>
      PARENT_FELLING_PERMITS.find((p) => p.value === values.parentFellingPermit) ??
      PARENT_FELLING_PERMITS[0],
    [values.parentFellingPermit],
  );

  const availableLogsForParent = useMemo(
    () => AVAILABLE_QR_LOGS.filter((l) => l.parentPermitId === values.parentFellingPermit),
    [values.parentFellingPermit],
  );

  const typedVolumeNum = Number(values.volumeM3.replace(/m³|m3/gi, '').trim()) || 0;
  const quotaPercentage = Math.min(
    100,
    Math.round(
      ((selectedParentPermit.totalQuotaM3 -
        selectedParentPermit.remainingQuotaM3 +
        typedVolumeNum) /
        selectedParentPermit.totalQuotaM3) *
        100,
    ),
  );
  const quotaOverLimit = typedVolumeNum > selectedParentPermit.remainingQuotaM3;

  const setField =
    (field: keyof TransportPermitFormValues) =>
    (e: { target: { value: string } }) => {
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

  const setScope = (scope: PermitScope) => {
    setValues((prev) => {
      const autoRef =
        !permit && (prev.tripOrConsignmentRef === 'TRP-089' || prev.tripOrConsignmentRef === 'CNS-015')
          ? scope === 'PER_CONSIGNMENT'
            ? 'CNS-015'
            : 'TRP-089'
          : prev.tripOrConsignmentRef;
      return { ...prev, scope, tripOrConsignmentRef: autoRef };
    });
  };

  function toggleQrLog(logId: string, logVol: number) {
    setValues((prev) => {
      const exists = prev.selectedLogIds.includes(logId);
      const nextLogs = exists
        ? prev.selectedLogIds.filter((id) => id !== logId)
        : [...prev.selectedLogIds, logId];

      const totalSelectedVol = AVAILABLE_QR_LOGS.filter((l) => nextLogs.includes(l.logId)).reduce(
        (sum, l) => sum + l.volumeM3,
        0,
      );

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

  function next() {
    const found = validateTransportPermit(
      values,
      STEP_FIELDS[step],
      selectedParentPermit.remainingQuotaM3,
    );
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  }

  async function save(draft: boolean) {
    const found = validateTransportPermit(
      values,
      draft ? DRAFT_FIELDS : undefined,
      draft ? undefined : selectedParentPermit.remainingQuotaM3,
    );
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found)));
      return;
    }

    setSaving(draft ? 'draft' : 'final');
    setApiError('');
    try {
      const input = toTransportPermitInput(values);
      const result = permit
        ? await updateTransportPermit(permit.id, input, { draft })
        : await createTransportPermit(input, { draft });
      onSaved(result, { created: !permit, draft });
      onClose();
    } catch (err: unknown) {
      if (err instanceof MockApiError && err.code === 'PERMIT_ID_EXISTS') {
        setApiError('A transport permit with this Permit ID already exists.');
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
    ? values.issueImmediately
      ? 'Issue Active Permit'
      : 'Create record'
    : t('common.saveChanges');

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow="Licences & permits · FR-08"
      title={permit ? `Edit ${permit.permitId}` : 'New Transport Permit'}
      description="Record a per-trip or batch consignment transport permit against an approved felling permit."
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
          <Button
            type="submit"
            form={FORM_ID}
            loading={saving === 'final'}
            disabled={saving === 'draft'}
          >
            {step < LAST_STEP ? t('common.continue') : finalLabel}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {apiError && <Callout tone="crit">{apiError}</Callout>}

        {step === 0 && (
          <>
            <FormSection number="01" title="Permit scope (FR-08)" columns={1}>
              <div className={styles.scopeCards} role="radiogroup" aria-label="Permit Scope">
                <button
                  type="button"
                  role="radio"
                  aria-checked={values.scope === 'PER_TRIP'}
                  className={[
                    styles.scopeCardBtn,
                    values.scope === 'PER_TRIP' && styles.scopeCardBtnActive,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setScope('PER_TRIP')}
                >
                  <span className={styles.scopeCardTitle}>Per Trip (Single Vehicle)</span>
                  <span className={styles.scopeCardDesc}>1 Permit → 1 Vehicle Trip</span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={values.scope === 'PER_CONSIGNMENT'}
                  className={[
                    styles.scopeCardBtn,
                    values.scope === 'PER_CONSIGNMENT' && styles.scopeCardBtnActive,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setScope('PER_CONSIGNMENT')}
                >
                  <span className={styles.scopeCardTitle}>Per Consignment (Batch)</span>
                  <span className={styles.scopeCardDesc}>
                    1 Permit → Multiple Scheduled Trips
                  </span>
                </button>
              </div>
            </FormSection>

            <FormSection number="02" title="Permit & quota reference (BR-01 & BR-04)">
              <TextField
                label="Transport Permit ID"
                placeholder="TP-2026-016"
                value={values.permitId}
                onChange={setField('permitId')}
                error={errors.permitId}
                inputClassName={styles.mono}
                readOnly={Boolean(permit)}
                required
              />

              <SelectField
                label="Parent Felling Permit"
                options={PARENT_FELLING_PERMITS}
                value={values.parentFellingPermit}
                onChange={setField('parentFellingPermit')}
                error={errors.parentFellingPermit}
                required
              />

              <FullWidth>
                <div className={styles.quotaMeterBox}>
                  <div className={styles.quotaMeterHeader}>
                    <span>
                      <strong>{selectedParentPermit.value}</strong> ({selectedParentPermit.siteName}{' '}
                      · {selectedParentPermit.species})
                    </span>
                    <span className={styles.mono}>
                      Remaining Quota:{' '}
                      <strong>{selectedParentPermit.remainingQuotaM3.toFixed(1)} m³</strong> /{' '}
                      {selectedParentPermit.totalQuotaM3.toFixed(1)} m³
                    </span>
                  </div>
                  <div className={styles.quotaTrack}>
                    <div
                      className={[
                        styles.quotaFill,
                        quotaOverLimit && styles.quotaFillDanger,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={{ width: `${quotaPercentage}%` }}
                    />
                  </div>
                </div>
              </FullWidth>

              <TextField
                label={
                  values.scope === 'PER_TRIP'
                    ? 'Trip Reference'
                    : 'Consignment Reference (Batch ID)'
                }
                placeholder={values.scope === 'PER_TRIP' ? 'TRP-089' : 'CNS-015'}
                value={values.tripOrConsignmentRef}
                onChange={setField('tripOrConsignmentRef')}
                error={errors.tripOrConsignmentRef}
                inputClassName={styles.mono}
                required
              />

              <TextField
                label="Delivery Note Reference (BR-04)"
                placeholder="DN-2026-090"
                value={values.deliveryNoteRef}
                onChange={setField('deliveryNoteRef')}
                error={errors.deliveryNoteRef}
                inputClassName={styles.mono}
                required
              />

              {values.scope === 'PER_CONSIGNMENT' && (
                <FullWidth>
                  <TextField
                    label="Scheduled Trips in Consignment Batch"
                    type="number"
                    min={2}
                    max={25}
                    value={values.scheduledTripsCount}
                    onChange={setField('scheduledTripsCount')}
                    error={errors.scheduledTripsCount}
                    hint="Number of scheduled vehicle trips covered under this batch transport permit."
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
              title="Traceable QR logs & volume (BR-03 & BR-15 Smalian Under-Bark)"
              description="Select QR-tagged logs from the parent felling permit to auto-calculate Smalian under-bark volume, or type the volume directly."
              columns={1}
            >
              <div className={styles.qrLogsSelector}>
                <div className={styles.qrLogsHead}>
                  <span className={styles.fieldLabel}>
                    Available QR Logs under {values.parentFellingPermit} (
                    {values.selectedLogIds.length} selected)
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleSelectAllLogs}
                  >
                    Select all logs
                  </Button>
                </div>
                <div className={styles.qrLogsGrid}>
                  {availableLogsForParent.map((log) => {
                    const checked = values.selectedLogIds.includes(log.logId);
                    return (
                      <button
                        key={log.logId}
                        type="button"
                        onClick={() => toggleQrLog(log.logId, log.volumeM3)}
                        className={[
                          styles.qrLogChip,
                          checked && styles.qrLogChipActive,
                        ]
                          .filter(Boolean)
                          .join(' ')}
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

            <FormSection number="04" title="Volume, route, validity & document">
              <TextField
                label="Timber Volume (m³, Smalian Under-Bark)"
                placeholder="14.2"
                inputMode="decimal"
                value={values.volumeM3}
                onChange={setField('volumeM3')}
                error={errors.volumeM3}
                hint={`Max available on ${selectedParentPermit.value}: ${selectedParentPermit.remainingQuotaM3.toFixed(1)} m³`}
                inputClassName={styles.mono}
                required
                autoFocus
              />

              <TextField
                label="Valid Until / Expiry Date (FR-07 / BR-06)"
                type="date"
                value={values.expiryDate}
                onChange={setField('expiryDate')}
                error={errors.expiryDate}
                required
              />

              <TextField
                label="Vehicle & Route"
                placeholder="WP LD-2210 (Ratnapura → Mill)"
                value={values.vehicleAndRoute}
                onChange={setField('vehicleAndRoute')}
                error={errors.vehicleAndRoute}
                required
              />

              <TextField
                label="Assigned Driver (Optional)"
                placeholder="e.g. K. Bandara"
                value={values.driverName}
                onChange={setField('driverName')}
              />

              <FullWidth>
                <div className={styles.uploadGroup}>
                  <span className={styles.fieldLabel}>Upload Signed Permit Document</span>
                  <div className={styles.uploadRow}>
                    <div className={styles.uploadDisplay}>
                      {values.documentName ? (
                        <span className={styles.mono}>{values.documentName}</span>
                      ) : (
                        <span className={styles.uploadPlaceholder}>PDF / PNG / JPEG</span>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      className={styles.hiddenFileInput}
                      onChange={handleFileChange}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Upload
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
            title="Review & issue transport permit"
            description="Check the transport permit details below before saving."
            columns={1}
          >
            <dl className={styles.details}>
              {[
                ['Transport Permit ID', values.permitId || '—'],
                [
                  'Permit Scope (FR-08)',
                  values.scope === 'PER_CONSIGNMENT'
                    ? `Per Consignment (Batch · ${values.scheduledTripsCount} Scheduled Trips)`
                    : PERMIT_SCOPE_LABEL[values.scope],
                ],
                ['Parent Felling Permit', values.parentFellingPermit || '—'],
                ['Trip / Consignment Ref', values.tripOrConsignmentRef || '—'],
                ['Delivery Note Ref (BR-04)', values.deliveryNoteRef || '—'],
                [
                  'Timber Volume (BR-15)',
                  values.volumeM3 ? `${values.volumeM3} m³ (Smalian Under-Bark)` : '—',
                ],
                [
                  'Traceable QR Logs (BR-03)',
                  values.selectedLogIds.length > 0
                    ? `${values.selectedLogIds.join(', ')} (${values.selectedLogIds.length} logs)`
                    : 'Auto-assigned from felling permit pool',
                ],
                ['Vehicle & Route', values.vehicleAndRoute || '—'],
                ['Driver', values.driverName || '—'],
                ['Valid Until (Expiry)', values.expiryDate || '—'],
                ['Document', values.documentName || '—'],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            <div className={styles.issueImmediateBox}>
              <Checkbox
                label="Verify quota and issue immediately as Active (skip Pending queue)"
                checked={values.issueImmediately}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, issueImmediately: e.target.checked }))
                }
              />
            </div>
          </FormSection>
        )}
      </form>
    </Dialog>
  );
}
