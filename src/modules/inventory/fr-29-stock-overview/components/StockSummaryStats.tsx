import { StatTiles } from '@/shared/components/ui/StatTiles';

import type { StockStats } from '../types';
import { formatQuantity, formatVolume } from '../utils/stock-helpers';

/** The four summary tiles (the shared StatTiles). Values come from calculateStats(), i.e. from the (mock) records. */
export function StockSummaryStats({ stats }: { stats: StockStats }) {
  return (
    <StatTiles
      label="Stock summary"
      tiles={[
        {
          id: 'raw',
          label: 'Raw Logs',
          value: formatQuantity(stats.rawLogCount),
          hint: `${formatVolume(stats.rawLogVolume)} total volume`,
          icon: 'tree',
        },
        {
          id: 'wip',
          label: 'Work-in-Progress',
          value: formatQuantity(stats.wipBatchCount),
          hint: `${formatVolume(stats.wipVolume)} across active batches`,
          icon: 'factory',
          tone: 'warn',
        },
        {
          id: 'finished',
          label: 'Finished Timber',
          value: formatVolume(stats.finishedVolume),
          hint: `${formatQuantity(stats.finishedItemCount)} items available`,
          icon: 'box',
          tone: 'ok',
        },
        {
          id: 'reserved',
          label: 'Reserved Stock',
          value: formatVolume(stats.reservedVolume),
          hint: `${formatQuantity(stats.reservedRecordCount)} items or batches reserved`,
          icon: 'shield',
        },
      ]}
    />
  );
}
