'use client';

/** FR-43 Export Sales - interactive 4-card KPI strip and quick-filter predicate. */
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportOrderStatus, ExportSaleItem } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';

export type QuickFilter = 'ALL' | 'DISPATCHED' | 'BLOCKED';

/** Shared predicate so the KPI count and table filter always match. */
export function matchesQuickFilter(item: ExportSaleItem, quickFilter: QuickFilter): boolean {
  if (quickFilter === 'ALL') return true;
  if (quickFilter === 'DISPATCHED') {
    return item.orderStatus === 'DISPATCHED' || item.orderStatus === 'DELIVERED';
  }
  return (
    (item.orderStatus === 'PENDING_DOCS' || item.orderStatus === 'REVISION_REQUIRED') &&
    item.documentStatus !== 'APPROVED'
  );
}

export function ExportSalesStats({
  items,
  quickFilter,
  statusFilter,
  onClearFilters,
  onToggleQuickFilter,
}: {
  items: ExportSaleItem[];
  quickFilter: QuickFilter;
  statusFilter: ExportOrderStatus | 'ALL';
  onClearFilters: () => void;
  onToggleQuickFilter: (next: QuickFilter) => void;
}) {
  const t = useT();

  const totalOrders = items.length;
  const dispatched = items.filter((item) => matchesQuickFilter(item, 'DISPATCHED')).length;
  const blockedOrders = items.filter((item) => matchesQuickFilter(item, 'BLOCKED')).length;
  const totalVolumeM3 = items
    .filter((item) => item.orderStatus !== 'CANCELLED')
    .reduce((sum, item) => sum + (item.volumeM3 ?? 0), 0);

  return (
    <div className={styles.stats} aria-label={t('exportSales.statsLabel')}>
      <button
        type="button"
        aria-pressed={quickFilter === 'ALL' && statusFilter === 'ALL'}
        className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'ALL' && statusFilter === 'ALL' ? styles.statActive : ''}`}
        onClick={onClearFilters}
      >
        <span className={styles.statLabel}>{t('exportSales.stat.totalOrders')}</span>
        <span className={styles.statValue}>{totalOrders}</span>
      </button>

      <button
        type="button"
        aria-pressed={quickFilter === 'DISPATCHED'}
        className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'DISPATCHED' ? styles.statActive : ''}`}
        onClick={() => onToggleQuickFilter('DISPATCHED')}
      >
        <span className={styles.statLabel}>{t('exportSales.stat.dispatched')}</span>
        <span className={styles.statValue}>{dispatched}</span>
      </button>

      <button
        type="button"
        aria-pressed={quickFilter === 'BLOCKED'}
        className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'BLOCKED' ? styles.statActive : ''}`}
        onClick={() => onToggleQuickFilter('BLOCKED')}
      >
        <span className={styles.statLabel}>{t('exportSales.stat.pendingDocs')}</span>
        <span className={styles.statValue}>{blockedOrders}</span>
        <span className={styles.statSub}>{t('exportSales.stat.br12Sub')}</span>
      </button>

      <div className={styles.statCard}>
        <span className={styles.statLabel}>{t('exportSales.stat.totalVolume')}</span>
        <span className={styles.statValue}>{totalVolumeM3.toFixed(2)} m³</span>
        <span className={styles.statSub}>{t('exportSales.stat.multiCurrencySub')}</span>
      </div>
    </div>
  );
}