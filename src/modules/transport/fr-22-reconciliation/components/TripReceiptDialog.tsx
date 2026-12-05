'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useFr22T } from '../i18n/messages';
import { computeTripMetrics } from '../schemas/reconciliation.schema';
import type { TransportTrip } from '../types/reconciliation.types';

import styles from './ReconciliationPage.module.css';
import { getTripBadgeDisplay } from './status';

interface TripReceiptDialogProps {
  trip: TransportTrip;
  onClose: () => void;
  onOpenReconciliation: () => void;
}

export function TripReceiptDialog({ trip, onClose, onOpenReconciliation }: TripReceiptDialogProps) {
  const t = useFr22T();
  const locale = useLocale();
  const badge = getTripBadgeDisplay(trip);
  const metrics = computeTripMetrics(trip.logs);
  const rec = trip.reconciliation;

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      eyebrow={t('fr22.dialog.receipt.eyebrow')}
      title={t('fr22.dialog.receipt.title', { tripCode: trip.tripCode })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={<Button onClick={onOpenReconciliation}>{t('fr22.trail.openReconciliation')}</Button>}
    >
      <div className={styles.form}>
        <div className={styles.receiptStatus}>
          <Badge tone={badge.tone}>{t(badge.labelKey)}</Badge>
          <span className={styles.mono}>{trip.permitRef}</span>
        </div>

        <dl className={styles.summary}>
          <div>
            <dt>{t('fr22.recon.vehicle')}</dt>
            <dd className={styles.mono}>
              {trip.vehicleNo} · {trip.driverName}
            </dd>
          </div>
          <div>
            <dt>{t('fr22.recon.routeOrigin')}</dt>
            <dd>{trip.routeLabel}</dd>
          </div>
          <div>
            <dt>{t('fr22.dialog.receipt.loaded')}</dt>
            <dd className={styles.mono}>
              {metrics.loadedCount} logs · {metrics.loadedVolumeM3.toFixed(2)} m³
            </dd>
          </div>
          <div>
            <dt>{t('fr22.dialog.receipt.received')}</dt>
            <dd className={styles.mono}>
              {metrics.receivedCount} logs · {metrics.receivedVolumeM3.toFixed(2)} m³
            </dd>
          </div>
          <div>
            <dt>{t('fr22.dialog.receipt.variance')}</dt>
            <dd className={styles.mono}>
              {metrics.missingCount > 0
                ? `-${metrics.missingCount} logs (-${metrics.varianceVolumeM3.toFixed(2)} m³)`
                : '0 logs (0.00 m³)'}
            </dd>
          </div>
          <div>
            <dt>{t('fr22.dialog.receipt.missingLogs')}</dt>
            <dd className={styles.mono}>
              {metrics.missingLogs.length > 0
                ? metrics.missingLogs.map((l) => l.logId).join(', ')
                : t('fr22.dialog.receipt.none')}
            </dd>
          </div>
          {rec && (
            <>
              <div>
                <dt>{t('fr22.dialog.receipt.submittedBy')}</dt>
                <dd>{rec.submittedBy}</dd>
              </div>
              <div>
                <dt>{t('fr22.dialog.receipt.submittedAt')}</dt>
                <dd>
                  {formatDate(rec.submittedAt, locale)} {formatTime(rec.submittedAt, locale)}
                </dd>
              </div>
              {rec.investigationNote && (
                <div>
                  <dt>{t('fr22.dialog.receipt.note')}</dt>
                  <dd>{rec.investigationNote}</dd>
                </div>
              )}
            </>
          )}
        </dl>
      </div>
    </Dialog>
  );
}
