'use client';

/** FR-43 Export Sales - interactive 4-card KPI strip and quick-filter predicate. */
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportOrderStatus, ExportSaleItem } from '../../types/export-sales.types';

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
    <StatTiles
      label={t('exportSales.statsLabel')}
      tiles={[
        {
          id: 'total',
          label: t('exportSales.stat.totalOrders'),
          value: totalOrders,
          icon: 'globe',
          onClick: onClearFilters,
          active: quickFilter === 'ALL' && statusFilter === 'ALL',
        },
        {
          id: 'dispatched',
          label: t('exportSales.stat.dispatched'),
          value: dispatched,
          icon: 'truck',
          tone: 'ok',
          onClick: () => onToggleQuickFilter('DISPATCHED'),
          active: quickFilter === 'DISPATCHED',
        },
        {
          id: 'blocked',
          label: t('exportSales.stat.pendingDocs'),
          value: blockedOrders,
          hint: t('exportSales.stat.br12Sub'),
          icon: 'warning',
          tone: blockedOrders ? 'crit' : 'neutral',
          onClick: () => onToggleQuickFilter('BLOCKED'),
          active: quickFilter === 'BLOCKED',
        },
        {
          id: 'volume',
          label: t('exportSales.stat.totalVolume'),
          value: totalVolumeM3.toFixed(2),
          unit: 'm³',
          icon: 'box',
        },
      ]}
    />
  );
}
