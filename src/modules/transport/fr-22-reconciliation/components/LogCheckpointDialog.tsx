'use client';

import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';

import { useFr22T } from '../i18n/messages';
import { validateCheckpointPass } from '../schemas/reconciliation.schema';
import type { LogCheckpointInput, TransportTrip, TripCheckpoint } from '../types/reconciliation.types';

import styles from './ReconciliationPage.module.css';

interface LogCheckpointDialogProps {
  trip: TransportTrip;
  checkpoint: TripCheckpoint;
  defaultOfficerName?: string;
  onClose: () => void;
  onConfirm: (input: LogCheckpointInput) => Promise<void>;
}

export function LogCheckpointDialog({
  trip,
  checkpoint,
  defaultOfficerName = '',
  onClose,
  onConfirm,
}: LogCheckpointDialogProps) {
  const t = useFr22T();
  const formId = useId();
  const [officerName, setOfficerName] = useState(defaultOfficerName);
  const [gpsCoords, setGpsCoords] = useState(checkpoint.gpsCoords ?? '6.4810° N, 80.5120° E');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: LogCheckpointInput = {
      tripId: trip.id,
      checkpointId: checkpoint.id,
      officerName,
      gpsCoords,
      note,
    };
    const nextErrors = validateCheckpointPass(payload);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setBusy(true);
    setFailed(null);
    try {
      await onConfirm(payload);
      onClose();
    } catch (err) {
      // The server's reason when it refused (for example the trip already arrived), else the general error.
      setFailed(err instanceof ApiError && err.serverMessage ? err.serverMessage : t('common.saveError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      eyebrow={t('fr22.dialog.cp.eyebrow')}
      title={t('fr22.dialog.cp.title', { tripCode: trip.tripCode })}
      description={t('fr22.dialog.cp.desc')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy}>
          {t('fr22.dialog.cp.submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{failed}</Callout>}

        <dl className={styles.summary}>
          <div>
            <dt>{t('fr22.dialog.cp.checkpointName')}</dt>
            <dd>{checkpoint.name}</dd>
          </div>
          <div>
            <dt>{t('fr22.recon.vehicle')}</dt>
            <dd className={styles.mono}>{trip.vehicleNo}</dd>
          </div>
          <div>
            <dt>{t('fr22.recon.permit')}</dt>
            <dd className={styles.mono}>{trip.permitRef}</dd>
          </div>
        </dl>

        <div className={styles.formRow}>
          <TextField
            label={t('fr22.dialog.cp.officer')}
            placeholder={t('fr22.dialog.cp.officerPlaceholder')}
            value={officerName}
            onChange={(e) => {
              setOfficerName(e.target.value);
              if (errors.officerName) setErrors({ ...errors, officerName: '' });
            }}
            error={errors.officerName ? t(errors.officerName) : undefined}
            required
            autoFocus
          />
          <TextField
            label={t('fr22.dialog.cp.gps')}
            placeholder={t('fr22.dialog.cp.gpsPlaceholder')}
            value={gpsCoords}
            onChange={(e) => setGpsCoords(e.target.value)}
            icon="mapPin"
          />
        </div>

        <TextField
          label={t('fr22.dialog.cp.note')}
          placeholder={t('fr22.dialog.cp.notePlaceholder')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note ? t(errors.note, { max: 240 }) : undefined}
        />
      </form>
    </Dialog>
  );
}
