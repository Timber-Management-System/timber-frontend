'use client';

import { Dialog } from '@/shared/components/ui/Dialog';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { Callout } from '@/shared/components/ui/Callout';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import {
  expectedCount, receiptLabel, rejectedCount, totalVolume, verifiedCount,
} from '../api/receivingWorkflow';
import type { ReceivingTrip } from '../types/live-receiving.types';
import ScannedLogs from './ScannedLogs';
import styles from './receiving.module.css';

export default function ReceiptModal({ trip, onClose }: { trip: ReceivingTrip; onClose: () => void }) {
  const t = useT();
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`logReceiving.${key}`, fallback);
  const details = [
    [tr('receiptNo', 'Receipt No.'), receiptLabel(trip)],
    [t('logReceiving.cols.trip'), trip.id],
    [t('logReceiving.cols.origin'), trip.origin],
    [t('logReceiving.cols.vehicle'), trip.vehicle],
    [tr('driver', 'Driver'), trip.driver],
    [tr('deliveryDate', 'Delivery Date'), trip.date],
    [tr('expectedLogs', 'Expected Logs'), expectedCount(trip)],
    [tr('verifiedLogs', 'Verified Logs'), verifiedCount(trip)],
    [tr('rejectedLogs', 'Rejected Logs'), rejectedCount(trip)],
    [tr('totalVolume', 'Total Volume'), `${totalVolume(trip).toFixed(3)} m³`],
  ];
  const receipt = trip.live?.receipt;
  if (receipt) {
    const yard = trip.live?.yards.find((item) => item.id === receipt.yardLocationId);
    details.splice(6, 0, [tr('yard', 'Yard location'), yard ? `${yard.code} — ${yard.name}` : `#${receipt.yardLocationId}`]);
  }

  return (
    <Dialog
      open size="lg" title={tr('receiptDetails', 'Receipt Details')} description={receiptLabel(trip)}
      onClose={onClose} footer={<Button variant="secondary" onClick={onClose}>{t('common.close')}</Button>}
    >
      <div className={styles.dialogContent}>
        <div className={styles.dialogStatus}><Badge tone="ok">{t('logReceiving.status.completed')}</Badge></div>
        <section className={styles.panel}>
          <div className={styles['panel-heading']}><h2>{tr('receiptInformation', 'Receipt Information')}</h2></div>
          <dl className={styles.dialogDetails}>
            {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </section>
        <ScannedLogs trip={trip} />
        {receipt?.status === 'CONFIRMED' && <Callout tone="info">{tr('physicalConfirmed', 'Physical receiving confirmed. Log lifecycle and inventory availability are managed separately.')}</Callout>}
        {!trip.live && <Callout tone="ok">{tr('demoCompleted', 'Receipt completed. This prototype does not update real inventory.')}</Callout>}
      </div>
    </Dialog>
  );
}
