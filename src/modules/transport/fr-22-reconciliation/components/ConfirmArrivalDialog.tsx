'use client';

import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';

import { useFr22T } from '../i18n/messages';
import { validateConfirmArrival } from '../schemas/reconciliation.schema';
import type { ConfirmArrivalInput, TransportTrip } from '../types/reconciliation.types';

import styles from './ReconciliationPage.module.css';

interface ConfirmArrivalDialogProps {
  inTransitTrips: TransportTrip[];
  initialTrip?: TransportTrip | null;
  defaultReceiver?: string;
  onClose: () => void;
  onConfirm: (input: ConfirmArrivalInput) => Promise<void>;
}

export function ConfirmArrivalDialog({
  inTransitTrips,
  initialTrip,
  defaultReceiver = 'Dilini Fernando (Yard Manager)',
  onClose,
  onConfirm,
}: ConfirmArrivalDialogProps) {
  const t = useFr22T();
  const formId = useId();
  const [tripId, setTripId] = useState(initialTrip?.id ?? inTransitTrips[0]?.id ?? '');
  const [sawmillReceiver, setSawmillReceiver] = useState(defaultReceiver);
  const [odometerKm, setOdometerKm] = useState('');
  const [arrivalNote, setArrivalNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = inTransitTrips.find((tr) => tr.id === tripId) ?? initialTrip ?? null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: ConfirmArrivalInput = {
      tripId,
      sawmillReceiver,
      odometerKm,
      arrivalNote,
    };
    const nextErrors = validateConfirmArrival(payload);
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
      eyebrow={t('fr22.dialog.arr.eyebrow')}
      title={t('fr22.dialog.arr.title')}
      description={t('fr22.dialog.arr.desc')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy} disabled={!tripId}>
          {t('fr22.dialog.arr.submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{failed}</Callout>}

        {inTransitTrips.length === 0 && !initialTrip ? (
          <Callout tone="info">{t('fr22.dialog.arr.noInTransit')}</Callout>
        ) : (
          <>
            {!initialTrip && (
              <SelectField
                label={t('fr22.dialog.arr.selectTrip')}
                placeholder={t('fr22.dialog.arr.selectTripPlaceholder')}
                value={tripId}
                onChange={(e) => {
                  setTripId(e.target.value);
                  if (errors.tripId) setErrors({ ...errors, tripId: '' });
                }}
                options={inTransitTrips.map((tr) => ({
                  value: tr.id,
                  label: `${tr.tripCode} · ${tr.vehicleNo} (${tr.routeLabel})`,
                }))}
                error={errors.tripId ? t(errors.tripId) : undefined}
                required
              />
            )}

            {selected && (
              <dl className={styles.summary}>
                <div>
                  <dt>{t('fr22.recon.tripId')}</dt>
                  <dd className={styles.mono}>{selected.tripCode}</dd>
                </div>
                <div>
                  <dt>{t('fr22.recon.vehicle')}</dt>
                  <dd className={styles.mono}>
                    {selected.vehicleNo} · {selected.driverName}
                  </dd>
                </div>
                <div>
                  <dt>{t('fr22.recon.routeOrigin')}</dt>
                  <dd>{selected.routeLabel}</dd>
                </div>
              </dl>
            )}

            <div className={styles.formRow}>
              <TextField
                label={t('fr22.dialog.arr.receiver')}
                placeholder={t('fr22.dialog.arr.receiverPlaceholder')}
                value={sawmillReceiver}
                onChange={(e) => {
                  setSawmillReceiver(e.target.value);
                  if (errors.sawmillReceiver) setErrors({ ...errors, sawmillReceiver: '' });
                }}
                error={errors.sawmillReceiver ? t(errors.sawmillReceiver) : undefined}
                required
              />
              <TextField
                label={t('fr22.dialog.arr.odometer')}
                placeholder={t('fr22.dialog.arr.odometerPlaceholder')}
                value={odometerKm}
                onChange={(e) => {
                  setOdometerKm(e.target.value);
                  if (errors.odometerKm) setErrors({ ...errors, odometerKm: '' });
                }}
                error={errors.odometerKm ? t(errors.odometerKm) : undefined}
                inputMode="numeric"
              />
            </div>

            <TextField
              label={t('fr22.dialog.arr.note')}
              placeholder={t('fr22.dialog.arr.notePlaceholder')}
              value={arrivalNote}
              onChange={(e) => setArrivalNote(e.target.value)}
            />
          </>
        )}
      </form>
    </Dialog>
  );
}
