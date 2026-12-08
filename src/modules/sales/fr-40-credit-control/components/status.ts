import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { ApprovalStatus } from '@/shared/types/sales-ledger';

import type { CreditStanding } from '../utils/credit';

export const STANDING_TONE: Record<CreditStanding, BadgeTone> = {
  ON_HOLD: 'crit',
  OVER_LIMIT: 'crit',
  NEAR_LIMIT: 'warn',
  OVERDUE: 'warn',
  OK: 'ok',
};

export const APPROVAL_TONE: Record<ApprovalStatus, BadgeTone> = {
  PENDING: 'warn',
  APPROVED: 'ok',
  REJECTED: 'crit',
};

export const CREDIT_LIST = '/sales/credit-control';
export const customerCreditHref = (code: string) => `${CREDIT_LIST}/${encodeURIComponent(code)}`;
