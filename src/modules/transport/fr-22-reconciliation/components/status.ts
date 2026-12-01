import type { BadgeTone } from '@/shared/components/ui/Badge';

import { computeTripMetrics } from '../schemas/reconciliation.schema';
import type { TransportTrip, TripStatus } from '../types/reconciliation.types';

export const TRIP_STATUS_TONE: Record<TripStatus, BadgeTone> = {
  IN_TRANSIT: 'warn',
  ARRIVED_PENDING: 'neutral',
  DISCREPANCY_FLAGGED: 'crit',
  RECONCILED_MATCHED: 'ok',
};

export function getTripBadgeDisplay(trip: TransportTrip): {
  tone: BadgeTone;
  labelKey: string;
} {
  if (trip.status === 'ARRIVED_PENDING') {
    const metrics = computeTripMetrics(trip.logs);
    if (metrics.missingCount > 0) {
      return { tone: 'warn', labelKey: 'fr22.status.ARRIVED_DISCREPANCY' };
    }
    return { tone: 'neutral', labelKey: 'fr22.status.ARRIVED_PENDING' };
  }
  return {
    tone: TRIP_STATUS_TONE[trip.status],
    labelKey: `fr22.status.${trip.status}`,
  };
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const csv = [headers, ...rows]
    .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
