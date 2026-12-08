import { remainingQuota } from '@/business-rules/br-01-permit-quota';
import type { BadgeTone } from '@/shared/components/ui/Badge';
import { diffDays } from '@/shared/lib/dates';

import type { FellingPermit } from '../types/felling-permit.types';

/** What people see: stored status plus the states worked out from dates and quota. */
export type PermitDisplayStatus =
  'DRAFT' | 'PENDING' | 'ACTIVE' | 'EXPIRING' | 'QUOTA_USED' | 'SUSPENDED' | 'EXPIRED' | 'REJECTED';

export const EXPIRING_DAYS = 30;

export function displayStatus(permit: FellingPermit, today: string): PermitDisplayStatus {
  if (permit.status !== 'ACTIVE') {
    return permit.status === 'PENDING' && permit.validUntil < today ? 'EXPIRED' : permit.status;
  }
  if (permit.validUntil < today) return 'EXPIRED';
  if (remainingQuota(permit.quotaM3, permit.usedM3) <= 0) return 'QUOTA_USED';
  if (diffDays(today, permit.validUntil) <= EXPIRING_DAYS) return 'EXPIRING';
  return 'ACTIVE';
}

export const STATUS_TONE: Record<PermitDisplayStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING: 'warn',
  ACTIVE: 'ok',
  EXPIRING: 'warn',
  QUOTA_USED: 'crit',
  SUSPENDED: 'crit',
  EXPIRED: 'crit',
  REJECTED: 'neutral',
};

/** True when felling against this permit is blocked (BR-01 / BR-06). */
export const blocksFelling = (s: PermitDisplayStatus) => ['QUOTA_USED', 'SUSPENDED', 'EXPIRED'].includes(s);
export const isEditable = (permit: FellingPermit) => permit.status === 'DRAFT' || permit.status === 'PENDING';
export const canAmend = (permit: FellingPermit) => permit.status === 'ACTIVE' || permit.status === 'SUSPENDED';
