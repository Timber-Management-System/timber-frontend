'use client';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { StockDetails } from '../types';
import {
  formatQuantity,
  formatTimestamp,
  formatVolume,
} from '../utils/stock-helpers';

import { StockDialog } from './StockDialog';
import { StockIcon } from './StockIcons';
import { StockStatusBadge } from './StockStatusBadge';
import styles from '../styles/stock-overview.module.css';

export interface StockDetailsDrawerProps {
  details: StockDetails;
  onClose: () => void;
  onRecordMovement: (itemId: string) => void;
}

function Info({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className={styles.infoItem}>
      <dt>{label}</dt>
      <dd className={mono ? styles.mono : undefined}>{value}</dd>
    </div>
  );
}

export function StockDetailsDrawer({ details, onClose, onRecordMovement }: StockDetailsDrawerProps) {
  const t = useT();
  const { record, location, traceability, information, history, pendingAdjustments } = details;
  const notAssigned = (value: string | null) => value ?? t('stockOverview.drawer.notAssigned');
  const age = record.updatedMinutesAgo < 1
    ? t('stockOverview.updatedAgo.justNow')
    : record.updatedMinutesAgo < 60
      ? t(record.updatedMinutesAgo === 1 ? 'stockOverview.updatedAgo.minute' : 'stockOverview.updatedAgo.minutes', { count: record.updatedMinutesAgo })
      : record.updatedMinutesAgo < 1440
        ? t(Math.floor(record.updatedMinutesAgo / 60) === 1 ? 'stockOverview.updatedAgo.hour' : 'stockOverview.updatedAgo.hours', { count: Math.floor(record.updatedMinutesAgo / 60) })
        : t(Math.floor(record.updatedMinutesAgo / 1440) === 1 ? 'stockOverview.updatedAgo.day' : 'stockOverview.updatedAgo.days', { count: Math.floor(record.updatedMinutesAgo / 1440) });

  return (
    <StockDialog variant="drawer" labelledBy="stock-drawer-title" onClose={onClose}>
      <header className={styles.drawerHead}>
        <div>
          <p className={styles.eyebrow}>{t('stockOverview.drawer.eyebrow')}</p>
          <h2 id="stock-drawer-title" className={styles.drawerTitle}>
            {record.itemCode}
          </h2>
          <p className={styles.drawerSub}>
            {t('stockOverview.drawer.lastUpdated', { type: t(`stockOverview.type.${record.type}`), age })}
          </p>
        </div>
        <Button variant="secondary" size="sm" iconOnly aria-label={t('stockOverview.drawer.closeAria')} onClick={onClose}>
          <StockIcon name="close" />
        </Button>
      </header>

      <div className={styles.drawerBody}>
        <p className={styles.drawerStatus}>
          <StockStatusBadge status={record.status} />
          <span>{t('stockOverview.drawer.liveRecord')}</span>
        </p>

        {pendingAdjustments.length > 0 && (
          <p className={styles.notice} role="status">
            {t(pendingAdjustments.length === 1 ? 'stockOverview.drawer.pendingAdjustments' : 'stockOverview.drawer.pendingAdjustmentsMany', { count: pendingAdjustments.length })}
          </p>
        )}

        <section className={styles.drawerCard} aria-labelledby="drawer-general">
          <h3 id="drawer-general" className={styles.drawerCardTitle}>
            {t('stockOverview.drawer.general')}
          </h3>
          <dl className={styles.infoGrid}>
            <Info label={t('stockOverview.drawer.fields.stockType')} value={t(`stockOverview.type.${record.type}`)} />
            <Info label={t('stockOverview.drawer.fields.species')} value={record.species} />
            <Info label={t('stockOverview.drawer.fields.quantity')} value={`${formatQuantity(record.quantity)} ${t('stockOverview.unit.pieces')}`} />
            <Info label={t('stockOverview.drawer.fields.totalVolume')} value={formatVolume(record.volume)} />
            <Info label={t('stockOverview.drawer.fields.grade')} value={t(`stockOverview.grade.${record.grade}`)} />
            <Info label={t('stockOverview.drawer.fields.dimensions')} value={record.size} />
            <Info label={t('stockOverview.drawer.fields.storageLocation')} value={location?.name ?? '-'} />
            <Info label={t('stockOverview.drawer.fields.currentStatus')} value={<StockStatusBadge status={record.status} />} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-trace">
          <h3 id="drawer-trace" className={styles.drawerCardTitle}>
            {t('stockOverview.drawer.traceability')}
          </h3>
          <dl className={styles.infoGrid}>
            <Info label={t('stockOverview.drawer.fields.originalTreeId')} value={notAssigned(traceability.originalTreeId)} mono />
            <Info label={t('stockOverview.drawer.fields.permitId')} value={notAssigned(traceability.permitId)} mono />
            <Info label={t('stockOverview.drawer.fields.logId')} value={notAssigned(traceability.logId)} mono />
            <Info label={t('stockOverview.drawer.fields.productionOrder')} value={notAssigned(traceability.productionOrder)} mono />
            <Info label={t('stockOverview.drawer.fields.qualityInspection')} value={t(`stockOverview.qualityInspection.${traceability.qualityInspection}`)} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-stock">
          <h3 id="drawer-stock" className={styles.drawerCardTitle}>
            {t('stockOverview.drawer.stockInfo')}
          </h3>
          <dl className={styles.infoGrid}>
            <Info label={t('stockOverview.drawer.fields.received')} value={formatVolume(information.received)} />
            <Info label={t('stockOverview.drawer.fields.processed')} value={formatVolume(information.processed)} />
            <Info label={t('stockOverview.drawer.fields.reserved')} value={formatVolume(information.reserved)} />
            <Info label={t('stockOverview.drawer.fields.dispatched')} value={formatVolume(information.dispatched)} />
            <Info label={t('stockOverview.drawer.fields.available')} value={formatVolume(information.available)} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-history">
          <h3 id="drawer-history" className={styles.drawerCardTitle}>
            {t('stockOverview.drawer.movementHistory')}
          </h3>
          <ol className={styles.timeline}>
            {history.map((entry) => (
              <li key={entry.id} className={styles.timelineItem}>
                <p className={styles.timelineTitle}>
                  {entry.kind === 'VERIFIED'
                    ? t('stockOverview.history.verified')
                    : entry.kind === 'RECEIVED'
                      ? t('stockOverview.history.received')
                      : entry.kind === 'TRANSFER' && entry.title.startsWith('Transferred to ')
                        ? t('stockOverview.history.transferredTo', { destination: entry.locationName ?? entry.title.slice('Transferred to '.length) })
                        : entry.title}
                </p>
                <p className={styles.timelineMeta}>
                  {formatTimestamp(entry.timestamp)} · {entry.actor === 'System'
                    ? t('stockOverview.actor.system')
                    : entry.actor === 'Yard Manager'
                      ? t('stockOverview.actor.yardManager')
                      : entry.actor}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <footer className={styles.drawerFoot}>
        <Button variant="secondary" onClick={onClose}>
          {t('stockOverview.drawer.close')}
        </Button>
        <Button leftIcon={<StockIcon name="transfer" />} onClick={() => onRecordMovement(record.id)}>
          {t('stockOverview.drawer.recordMovement')}
        </Button>
      </footer>
    </StockDialog>
  );
}
