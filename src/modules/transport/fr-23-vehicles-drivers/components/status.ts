import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { ComplianceState, VehicleStatus } from '../types/fleet.types';

export const COMPLIANCE_TONE: Record<ComplianceState, BadgeTone> = {
  VALID: 'ok',
  EXPIRING_SOON: 'warn',
  EXPIRED: 'crit',
};

export const VEHICLE_STATUS_TONE: Record<VehicleStatus, BadgeTone> = {
  ACTIVE: 'ok',
  IN_WORKSHOP: 'crit',
  STANDBY: 'neutral',
};

export function complianceLabelArgs(
  state: ComplianceState,
  daysRemaining: number,
): {
  key: string;
  params?: Record<string, string | number>;
} {
  if (state === 'VALID') {
    return { key: 'fr23.compliance.VALID' };
  }
  if (daysRemaining === 0) {
    return { key: 'fr23.compliance.EXPIRED_TODAY' };
  }
  if (state === 'EXPIRED') {
    return { key: 'fr23.compliance.EXPIRED', params: { days: Math.abs(daysRemaining) } };
  }
  return { key: 'fr23.compliance.EXPIRING_SOON', params: { days: daysRemaining } };
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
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
