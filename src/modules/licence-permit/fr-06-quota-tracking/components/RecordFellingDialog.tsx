'use client';

import { useRef, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { describeQuotaError, recordFelling } from '../api/quota.api';
import {
  canSubmitFelling,
  previewQuota,
  validateFellingForm,
  type FellingFormValues,
} from '../schemas/felling-entry.schema';
import type { QuotaApiFailure, QuotaPermit, RecordFellingResult } from '../types/quota.types';
import { formatM3 } from '../utils/format';

import styles from './QuotaTracking.module.css';

interface Props {
  open: boolean;
  onClose: () => void;
  permits: QuotaPermit[];
  defaultPermitId: string;
  /** Called after the SERVER accepted the entry. The page then re-reads the real quota. */
  onRecorded: (result: RecordFellingResult) => void;
  /** Called when the server says the quota changed or rejected the entry: re-read the permits. */
  onStale: () => void;
}

const newKey = () => crypto.randomUUID();

/**
 * S-02.5 "Record felling entry" with the two validation states. Mount it with a fresh `key` each
 * time it opens so the form and the idempotency key start clean.
 */
export function RecordFellingDialog({ open, onClose, permits, defaultPermitId, onRecorded, onStale }: Props) {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const today = companyToday();

  const first = permits.find((p) => p.id === defaultPermitId);
  const [values, setValues] = useState<FellingFormValues>({
    permitId: defaultPermitId,
    species: first?.species.length === 1 ? first.species[0] : '',
    fellingDate: today,
    logCount: '',
    volumeM3: '',
  });
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<QuotaApiFailure | null>(null);

  // Guards against a double click / double Enter before React re-renders the disabled button.
  const inFlight = useRef(false);
  // Same key for repeated clicks on the same data; a new key as soon as the data changes.
  const keyRef = useRef(newKey());

  const permit = permits.find((p) => p.id === values.permitId);
  const errors = validateFellingForm(values, permit, today);
  const preview = previewQuota(permit, values.volumeM3);
  const canSubmit = canSubmitFelling(values, permit, today);

  const update = (patch: Partial<FellingFormValues>) => {
    setValues((v) => {
      const next = { ...v, ...patch };
      if (patch.permitId !== undefined && patch.permitId !== v.permitId) {
        const p = permits.find((x) => x.id === patch.permitId);
        next.species = p?.species.length === 1 ? p.species[0] : '';
      }
      return next;
    });
    setFailure(null);
    keyRef.current = newKey();
  };

  const submit = async () => {
    setTouched(true);
    if (inFlight.current || !canSubmit || !permit) return;
    inFlight.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      const result = await recordFelling(
        {
          permitId: permit.id,
          fellingDate: values.fellingDate,
          species: values.species,
          logCount: Number(values.logCount),
          volumeM3: Number(values.volumeM3),
          expectedPermitVersion: permit.version,
          idempotencyKey: keyRef.current,
        },
        session?.user?.fullName ?? '',
      );
      onRecorded(result);
      onClose();
    } catch (error) {
      const f = describeQuotaError(error);
      setFailure(f);
      if (f.code !== 'UNKNOWN') onStale(); // show the server's real balance
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const shown = (key: keyof FellingFormValues) => {
    const error = touched || values[key] !== '' ? errors[key] : undefined;
    return error ? t(error) : undefined;
  };
  const permitOptions = permits.map((p) => ({
    value: p.id,
    label: `${p.reference} · ${p.siteName}${p.status === 'ACTIVE' ? '' : ` (${t('quota.notActive')})`}`,
  }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      closeOnEscape={!submitting}
      size="md"
      eyebrow={t('quota.title')}
      title={t('quota.dialog.title')}
      description={t('quota.dialog.description')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={submitting}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button onClick={submit} disabled={!canSubmit || submitting} loading={submitting}>
          {t('quota.dialog.submit')}
        </Button>
      }
    >
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        {failure && (
          <div className={styles.full}>
            <Callout
              tone="crit"
              title={
                failure.code === 'QUOTA_EXCEEDED' || failure.code === 'QUOTA_EXHAUSTED'
                  ? t('quota.dialog.exceeded')
                  : t('quota.dialog.notSaved')
              }
            >
              {t(`quota.failure.${failure.code}`)}
              {failure.availableM3 !== undefined && (
                <>
                  {' '}
                  {t('quota.dialog.availableRequested', {
                    available: `${formatM3(failure.availableM3, locale)} m³`,
                    requested: failure.requestedM3 !== undefined ? `${formatM3(failure.requestedM3, locale)} m³` : '—',
                  })}
                </>
              )}
            </Callout>
          </div>
        )}

        <SelectField
          className={styles.full}
          label={t('quota.dialog.permit')}
          required
          placeholder={t('common.select')}
          options={permitOptions}
          value={values.permitId}
          error={shown('permitId')}
          onChange={(e) => update({ permitId: e.target.value })}
        />
        <SelectField
          label={t('quota.dialog.species')}
          required
          placeholder={t('common.select')}
          options={(permit?.species ?? []).map((s) => ({ value: s, label: s }))}
          value={values.species}
          error={shown('species')}
          onChange={(e) => update({ species: e.target.value })}
        />
        <TextField
          label={t('quota.col.date')}
          type="date"
          required
          max={today}
          value={values.fellingDate}
          error={shown('fellingDate')}
          onChange={(e) => update({ fellingDate: e.target.value })}
        />
        <TextField
          label={t('quota.dialog.logs')}
          required
          inputMode="numeric"
          value={values.logCount}
          error={shown('logCount')}
          onChange={(e) => update({ logCount: e.target.value })}
        />
        <TextField
          label={t('quota.dialog.volume')}
          required
          inputMode="decimal"
          value={values.volumeM3}
          error={shown('volumeM3')}
          onChange={(e) => update({ volumeM3: e.target.value })}
        />
        <TextField
          className={styles.full}
          label={t('quota.dialog.officer')}
          value={session?.user?.fullName ?? ''}
          readOnly
          hint={t('quota.dialog.officerHint')}
        />

        {permit && (
          <div className={styles.full} aria-live="polite">
            {preview.state === 'allowed' && (
              <div className={`${styles.preview} ${styles.previewOk}`} role="status">
                <p className={styles.previewTitle}>
                  <span>{t('quota.dialog.projection')}</span>
                  <span>{t('quota.dialog.within')}</span>
                </p>
                <div className={styles.figures}>
                  <div className={styles.figure}>
                    <span>{t('quota.dialog.available')}</span>
                    <strong>{formatM3(preview.availableM3, locale)} m³</strong>
                  </div>
                  <div className={styles.figure}>
                    <span>{t('quota.dialog.requested')}</span>
                    <strong>{formatM3(preview.requestedM3, locale)} m³</strong>
                  </div>
                  <div className={`${styles.figure} ${styles.figureOk}`}>
                    <span>{t('quota.dialog.after')}</span>
                    <strong>{formatM3(preview.afterM3, locale)} m³</strong>
                  </div>
                </div>
              </div>
            )}
            {preview.state === 'blocked' && (
              <div className={`${styles.preview} ${styles.previewBad}`}>
                <Callout tone="crit" title={t('quota.dialog.exceeded')}>
                  {preview.exhausted
                    ? t('quota.dialog.noneLeft')
                    : t('quota.dialog.over', { deficit: `${formatM3(preview.deficitM3, locale)} m³` })}
                </Callout>
                <div className={styles.figures}>
                  <div className={styles.figure}>
                    <span>{t('quota.dialog.available')}</span>
                    <strong>{formatM3(preview.availableM3, locale)} m³</strong>
                  </div>
                  <div className={styles.figure}>
                    <span>{t('quota.dialog.requested')}</span>
                    <strong>{formatM3(preview.requestedM3, locale)} m³</strong>
                  </div>
                  <div className={`${styles.figure} ${styles.figureBad}`}>
                    <span>{t('quota.dialog.deficit')}</span>
                    <strong>−{formatM3(preview.deficitM3, locale)} m³</strong>
                  </div>
                </div>
                <div className={styles.actionsRow}>
                  {preview.availableM3 > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => update({ volumeM3: String(preview.availableM3) })}
                    >
                      {t('quota.dialog.useMax', { volume: `${formatM3(preview.availableM3, locale)} m³` })}
                    </Button>
                  )}
                  <span>{t('quota.dialog.reduce')}</span>
                </div>
              </div>
            )}
            {preview.state === 'idle' && (
              <div className={styles.preview} role="status">
                <p className={styles.previewTitle}>
                  <span>{t('quota.dialog.availableOnPermit')}</span>
                </p>
                <div className={styles.figure}>
                  <strong>{formatM3(Math.max(0, permit.allocatedM3 - permit.usedM3), locale)} m³</strong>
                </div>
              </div>
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
}
