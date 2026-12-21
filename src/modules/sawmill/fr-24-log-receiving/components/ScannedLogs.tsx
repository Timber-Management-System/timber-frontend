'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import { expectedCount, scannedLogs, verifiedCount } from '../api/receivingWorkflow';
import type { ReceivingLog, ReceivingTrip } from '../types/live-receiving.types';
import styles from './receiving.module.css';

export default function ScannedLogs({
  trip,
  onRemove,
  busy = false,
}: {
  trip: ReceivingTrip;
  onRemove?: (log: ReceivingLog) => void;
  busy?: boolean;
}) {
  const t = useT();
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`logReceiving.${key}`, fallback);
  const rows = scannedLogs(trip);
  return (
    <section className={styles.panel}>
      <div className={styles['panel-heading']}>
        <div>
          <h2>{tr('scannedLogs', 'Scanned Logs')}</h2>
          <p className={styles.muted}>{tr('scannedHint', 'Verified logs included in this receipt.')}</p>
        </div>
        <Badge tone="neutral">{verifiedCount(trip)} / {expectedCount(trip)}</Badge>
      </div>
      <DataTable caption={tr('scannedLogs', 'Scanned Logs')} minWidth={760} empty={
        <div className={styles.emptyState}>{tr('noVerifiedLogs', 'No verified logs have been added to this receipt yet.')}</div>
      }>
        <thead>
          <tr>
            <th scope="col">{tr('logId', 'Log ID')}</th>
            <th scope="col">#</th>
            <th scope="col">{tr('treeId', 'Tree ID')}</th>
            <th scope="col">{tr('species', 'Species')}</th>
            <th scope="col" className={tableStyles.num}>{trip.live ? tr('girth', 'Girth (cm)') : tr('diameter', 'Dia. (cm)')}</th>
            <th scope="col" className={tableStyles.num}>{tr('length', 'Length (m)')}</th>
            <th scope="col" className={tableStyles.num}>{tr('volume', 'Volume (m³)')}</th>
            <th scope="col">{t('logReceiving.cols.status')}</th>
            {onRemove && <th scope="col">{t('logReceiving.cols.actions')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((log, index) => (
            <tr key={log.lineId ?? log.id}>
              <td className={tableStyles.mono}>{log.id}</td>
              <td>{index + 1}</td>
              <td>{log.treeId}</td>
              <td>{log.species}</td>
              <td className={tableStyles.num}>{(trip.live ? log.girthCm : log.diameter) ?? '—'}</td>
              <td className={tableStyles.num}>{log.length ?? '—'}</td>
              <td className={tableStyles.num}>{log.volume?.toFixed(3) ?? '—'}</td>
              <td><Badge tone="ok">{tr('verified', 'Verified')}</Badge></td>
              {onRemove && (
                <td className={tableStyles.actions}>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => onRemove(log)}>
                    <span className={styles.removeAction}>{tr('remove', 'Remove')}</span>
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </DataTable>
    </section>
  );
}
