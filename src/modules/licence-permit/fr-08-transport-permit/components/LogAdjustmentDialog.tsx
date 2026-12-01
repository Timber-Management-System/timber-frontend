'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';

import { logTransportPermitAdjustment } from '../api/transport-permit.api';
import type { TransportPermit } from '../types/transport-permit.types';

import styles from './TransportPermitsPage.module.css';

const FORM_ID = 'fr08-log-adjustment-form';

export function LogAdjustmentDialog({
  permit,
  onClose,
  onSaved,
}: {
  permit: TransportPermit;
  onClose: () => void;
  onSaved: (updated: TransportPermit) => void;
}) {
  const [volumeM3, setVolumeM3] = useState(String(permit.volumeM3));
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [volumeError, setVolumeError] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedReason = reason.trim();
    const volNum = Number(volumeM3.replace(/m³|m3/gi, '').trim());

    let hasErr = false;
    if (!trimmedReason) {
      setReasonError('Adjustment reason is required for the BR-09 audit trail.');
      hasErr = true;
    }
    if (!Number.isFinite(volNum) || volNum <= 0) {
      setVolumeError('Enter a valid volume greater than 0 m³.');
      hasErr = true;
    }
    if (hasErr) return;

    setSaving(true);
    setFailed(false);
    try {
      const updated = await logTransportPermitAdjustment(permit.id, trimmedReason, volNum);
      onSaved(updated);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      eyebrow="BR-09 · IMMUTABLE AUDIT ADJUSTMENT"
      title={`Log Adjustment · ${permit.permitId}`}
      description="Records tied to a permit cannot be deleted. Enter the corrected volume and reason to append an immutable adjustment entry."
      closeLabel="Close"
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            Record Adjustment
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">Could not save the adjustment. Please try again.</Callout>}

        <TextField
          label="Corrected Volume (m³, Smalian Under-Bark)"
          inputMode="decimal"
          value={volumeM3}
          onChange={(e) => {
            setVolumeM3(e.target.value);
            if (volumeError) setVolumeError('');
          }}
          error={volumeError}
          inputClassName={styles.mono}
          required
        />

        <TextField
          label="Adjustment Reason (BR-09 Audit Log)"
          placeholder="e.g. Recalculated Smalian under-bark volume at checkpoint verification"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (reasonError) setReasonError('');
          }}
          error={reasonError}
          required
          autoFocus
        />
      </form>
    </Dialog>
  );
}
