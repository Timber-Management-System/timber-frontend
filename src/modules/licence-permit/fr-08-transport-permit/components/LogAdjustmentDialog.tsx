'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { logTransportPermitAdjustment } from '../api/transport-permit.api';
import type { TransportPermit } from '../types/transport-permit.types';

import styles from './TransportPermitsPage.module.css';

const FORM_ID = 'fr08-log-adjustment-form';
const MIN_REASON = 10;

/** BR-09: an issued permit is never edited or deleted; a correction is added with its reason. */
export function LogAdjustmentDialog({
  permit,
  actorName,
  onClose,
  onSaved,
}: {
  permit: TransportPermit;
  actorName: string;
  onClose: () => void;
  onSaved: (updated: TransportPermit) => void;
}) {
  const t = useT();
  const [volumeM3, setVolumeM3] = useState(String(permit.volumeM3));
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [volumeError, setVolumeError] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = reason.trim();
    const volume = Number(volumeM3.replace(/m³|m3/gi, '').trim());
    const rErr = trimmed.length < MIN_REASON ? t('transportPermit.error.reason', { n: MIN_REASON }) : '';
    const vErr = !Number.isFinite(volume) || volume <= 0 ? t('transportPermit.error.volume') : '';
    setReasonError(rErr);
    setVolumeError(vErr);
    if (rErr || vErr) return;

    setSaving(true);
    setFailed(false);
    try {
      onSaved(await logTransportPermitAdjustment(permit.id, trimmed, volume, actorName));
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
      eyebrow={permit.permitId}
      title={t('transportPermit.adjust')}
      description={t('transportPermit.adjustText')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            {t('transportPermit.adjustSave')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}
        <TextField
          label={t('transportPermit.adjustVolume')}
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
        <TextAreaField
          label={t('common.reason')}
          hint={t('transportPermit.adjustReasonHint')}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (reasonError) setReasonError('');
          }}
          error={reasonError}
          rows={3}
          required
          autoFocus
        />
      </form>
    </Dialog>
  );
}
