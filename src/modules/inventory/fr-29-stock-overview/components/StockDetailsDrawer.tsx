'use client';

import { Button } from '@/shared/components/ui/Button';

import type { StockDetails } from '../types';
import {
  formatGrade,
  formatQuantity,
  formatStockType,
  formatTimestamp,
  formatUpdatedAgo,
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
  const { record, location, traceability, information, history, pendingAdjustments } = details;
  const notAssigned = (value: string | null) => value ?? 'Not assigned';

  return (
    <StockDialog variant="drawer" labelledBy="stock-drawer-title" onClose={onClose}>
      <header className={styles.drawerHead}>
        <div>
          <p className={styles.eyebrow}>Record details</p>
          <h2 id="stock-drawer-title" className={styles.drawerTitle}>
            {record.itemCode}
          </h2>
          <p className={styles.drawerSub}>
            {formatStockType(record.type)} · Last updated {formatUpdatedAgo(record.updatedMinutesAgo)}
          </p>
        </div>
        <Button variant="secondary" size="sm" iconOnly aria-label="Close record details" onClick={onClose}>
          <StockIcon name="close" />
        </Button>
      </header>

      <div className={styles.drawerBody}>
        <p className={styles.drawerStatus}>
          <StockStatusBadge status={record.status} />
          <span>Live inventory record</span>
        </p>

        {pendingAdjustments.length > 0 && (
          <p className={styles.notice} role="status">
            {pendingAdjustments.length} stock adjustment{pendingAdjustments.length === 1 ? '' : 's'} pending supervisor
            approval. Stock values are unchanged until approved.
          </p>
        )}

        <section className={styles.drawerCard} aria-labelledby="drawer-general">
          <h3 id="drawer-general" className={styles.drawerCardTitle}>
            General information
          </h3>
          <dl className={styles.infoGrid}>
            <Info label="Stock type" value={formatStockType(record.type)} />
            <Info label="Species" value={record.species} />
            <Info label="Quantity" value={`${formatQuantity(record.quantity)} pieces`} />
            <Info label="Total volume" value={formatVolume(record.volume)} />
            <Info label="Grade" value={formatGrade(record.grade)} />
            <Info label="Dimensions" value={record.size} />
            <Info label="Storage location" value={location?.name ?? '—'} />
            <Info label="Current status" value={<StockStatusBadge status={record.status} />} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-trace">
          <h3 id="drawer-trace" className={styles.drawerCardTitle}>
            Traceability
          </h3>
          <dl className={styles.infoGrid}>
            <Info label="Original Tree ID" value={notAssigned(traceability.originalTreeId)} mono />
            <Info label="Permit ID" value={notAssigned(traceability.permitId)} mono />
            <Info label="Log ID" value={notAssigned(traceability.logId)} mono />
            <Info label="Production Order" value={notAssigned(traceability.productionOrder)} mono />
            <Info label="Quality Inspection" value={traceability.qualityInspection} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-stock">
          <h3 id="drawer-stock" className={styles.drawerCardTitle}>
            Stock information
          </h3>
          <dl className={styles.infoGrid}>
            <Info label="Received" value={formatVolume(information.received)} />
            <Info label="Processed" value={formatVolume(information.processed)} />
            <Info label="Reserved" value={formatVolume(information.reserved)} />
            <Info label="Dispatched" value={formatVolume(information.dispatched)} />
            <Info label="Available" value={formatVolume(information.available)} />
          </dl>
        </section>

        <section className={styles.drawerCard} aria-labelledby="drawer-history">
          <h3 id="drawer-history" className={styles.drawerCardTitle}>
            Movement history
          </h3>
          <ol className={styles.timeline}>
            {history.map((entry) => (
              <li key={entry.id} className={styles.timelineItem}>
                <p className={styles.timelineTitle}>{entry.title}</p>
                <p className={styles.timelineMeta}>
                  {formatTimestamp(entry.timestamp)} · {entry.actor}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <footer className={styles.drawerFoot}>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        <Button leftIcon={<StockIcon name="transfer" />} onClick={() => onRecordMovement(record.id)}>
          Record movement
        </Button>
      </footer>
    </StockDialog>
  );
}
