'use client';

import { StatTiles } from '@/shared/components/ui/StatTiles';

import type { InventorySummary } from '../types';

interface StockSummaryCardsProps {
  summary: InventorySummary | null;
  isLoading?: boolean;
}

/** The four stock KPIs at the top of the report (the shared StatTiles). */
export function StockSummaryCards({ summary, isLoading = false }: StockSummaryCardsProps) {
  const show = (value: string | number) => (isLoading || !summary ? '-' : value);
  return (
    <StatTiles
      label="Stock overview"
      tiles={[
        {
          id: 'raw-logs',
          label: 'Raw logs',
          value: show(summary?.rawLogsCount ?? 0),
          hint: 'Arrival logs in yard',
          icon: 'tree',
        },
        {
          id: 'wip',
          label: 'In processing',
          value: show(summary?.wipCount ?? 0),
          hint: 'At sawmills and bays',
          icon: 'factory',
        },
        {
          id: 'finished',
          label: 'Finished timber',
          value: show(summary?.finishedVolumeM3 ?? 0),
          unit: summary && !isLoading ? 'm³' : undefined,
          hint: 'Seasoned & graded racks',
          icon: 'box',
          tone: 'ok',
        },
        {
          id: 'reserved',
          label: 'Reserved',
          value: show(summary?.reservedVolumeM3 ?? 0),
          unit: summary && !isLoading ? 'm³' : undefined,
          hint: 'Allocated to orders',
          icon: 'shield',
          tone: 'warn',
        },
      ]}
    />
  );
}
