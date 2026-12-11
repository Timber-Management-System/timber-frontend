import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { TransportPermit, TransportPermitStatus } from '../types/transport-permit.types';

export const PERMIT_STATUS_TONE: Record<TransportPermitStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING: 'warn',
  ACTIVE: 'ok',
  IN_TRANSIT: 'neutral',
  EXPIRED: 'crit',
  REJECTED: 'crit',
};

/** Labels are translation keys: t(`transportPermit.status.${status}`), t(`transportPermit.scope.${scope}`). */
export const isEditable = (status: TransportPermitStatus) => status === 'DRAFT' || status === 'PENDING';

/** BR-06: an expired or rejected permit cannot move timber. */
export const isBlocked = (p: Pick<TransportPermit, 'status'>) => p.status === 'EXPIRED' || p.status === 'REJECTED';

export const expiresSoon = (p: Pick<TransportPermit, 'status' | 'expiresInHours'>) =>
  !isBlocked(p) &&
  p.status !== 'DRAFT' &&
  p.expiresInHours !== undefined &&
  p.expiresInHours > 0 &&
  p.expiresInHours <= 48;

/** Per trip: one dispatch while active. Per consignment: until every scheduled trip has gone. */
export function canDispatch(p: TransportPermit): boolean {
  if (p.status !== 'ACTIVE' && p.status !== 'IN_TRANSIT') return false;
  if (p.scope === 'PER_TRIP') return p.status === 'ACTIVE';
  return (p.completedTripsCount ?? 0) < (p.scheduledTripsCount ?? 1);
}
