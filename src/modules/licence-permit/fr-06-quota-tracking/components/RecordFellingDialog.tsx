'use client';

import { useRef, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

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

  const shown = (key: keyof FellingFormValues) => (touched || values[key] !== '' ? errors[key] : undefined);
  const permitOptions = permits.map((p) => ({
    value: p.id,
    label: `${p.reference} · ${p.siteName}${p.status === 'ACTIVE' ? '' : ' (not active)'}`,
  }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      closeOnEscape={!submitting}
      size="md"
      eyebrow="Felling quota"
      title="Record felling entry"
      description="The quota is checked as you type. The server checks it again when you submit."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit || submitting} loading={submitting}>
            Submit felling record
          </Button>
        </>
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
                  ? 'Exceedance limit triggered'
                  : 'Entry not saved'
              }
            >
              {failure.message}
              {failure.availableM3 !== undefined && (
                <>
                  {' '}
                  Available quota: <strong>{formatM3(failure.availableM3, locale)} m³</strong>
                  {failure.requestedM3 !== undefined && (
                    <>
                      , requested: <strong>{formatM3(failure.requestedM3, locale)} m³</strong>
                    </>
                  )}
                  .
                </>
              )}
            </Callout>
          </div>
        )}

        <SelectField
          className={styles.full}
          label="Felling permit"
          required
          placeholder="Select a permit"
          options={permitOptions}
          value={values.permitId}
          error={shown('permitId')}
          onChange={(e) => update({ permitId: e.target.value })}
        />
        <SelectField
          label="Timber species"
          required
          placeholder="Select species"
          options={(permit?.species ?? []).map((s) => ({ value: s, label: s }))}
          value={values.species}
          error={shown('species')}
          onChange={(e) => update({ species: e.target.value })}
        />
        <TextField
          label="Felling date"
          type="date"
          required
          max={today}
          value={values.fellingDate}
          error={shown('fellingDate')}
          onChange={(e) => update({ fellingDate: e.target.value })}
        />
        <TextField
          label="Log count (pieces)"
          required
          inputMode="numeric"
          value={values.logCount}
          error={shown('logCount')}
          onChange={(e) => update({ logCount: e.target.value })}
        />
        <TextField
          label="Volume to fell (m³)"
          required
          inputMode="decimal"
          value={values.volumeM3}
          error={shown('volumeM3')}
          onChange={(e) => update({ volumeM3: e.target.value })}
        />
        <TextField
          className={styles.full}
          label="Field officer"
          value={session?.user?.fullName ?? ''}
          readOnly
          hint="Taken from your sign-in."
        />

        {permit && (
          <div className={styles.full} aria-live="polite">
            {preview.state === 'allowed' && (
              <div className={`${styles.preview} ${styles.previewOk}`} role="status">
                <p className={styles.previewTitle}>
                  <span>Live quota projection</span>
                  <span>Within allowance</span>
                </p>
                <div className={styles.figures}>
                  <div className={styles.figure}>
                    <span>Available</span>
                    <strong>{formatM3(preview.availableM3, locale)} m³</strong>
                  </div>
                  <div className={styles.figure}>
                    <span>Requested</span>
                    <strong>{formatM3(preview.requestedM3, locale)} m³</strong>
                  </div>
                  <div className={`${styles.figure} ${styles.figureOk}`}>
                    <span>Remaining after entry</span>
                    <strong>{formatM3(preview.afterM3, locale)} m³</strong>
                  </div>
                </div>
              </div>
            )}
            {preview.state === 'blocked' && (
              <div className={`${styles.preview} ${styles.previewBad}`}>
                <Callout tone="crit" title="Exceedance limit triggered">
                  {preview.exhausted
                    ? 'This permit has no quota left. Felling record cannot be submitted.'
                    : `Exceeds available quota by ${formatM3(preview.deficitM3, locale)} m³. Felling record cannot be submitted.`}
                </Callout>
                <div className={styles.figures}>
                  <div className={styles.figure}>
                    <span>Available</span>
                    <strong>{formatM3(preview.availableM3, locale)} m³</strong>
                  </div>
                  <div className={styles.figure}>
                    <span>Requested</span>
                    <strong>{formatM3(preview.requestedM3, locale)} m³</strong>
                  </div>
                  <div className={`${styles.figure} ${styles.figureBad}`}>
                    <span>Deficit</span>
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
                      Use maximum available ({formatM3(preview.availableM3, locale)} m³)
                    </Button>
                  )}
                  <span>Reduce the volume, or ask a Compliance Officer to amend the permit quota.</span>
                </div>
              </div>
            )}
            {preview.state === 'idle' && (
              <div className={styles.preview} role="status">
                <p className={styles.previewTitle}>
                  <span>Quota available on this permit</span>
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
