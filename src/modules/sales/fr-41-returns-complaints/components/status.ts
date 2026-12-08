import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { CaseStatus, CaseType } from '@/shared/types/sales-ledger';

export const CASE_STATUS_TONE: Record<CaseStatus, BadgeTone> = {
  OPEN: 'warn',
  INSPECTION: 'warn',
  AWAITING_APPROVAL: 'warn',
  RESOLVED: 'ok',
  REJECTED: 'neutral',
  CLOSED: 'neutral',
};

export const CASE_TYPE_TONE: Record<CaseType, BadgeTone> = {
  RETURN: 'crit',
  COMPLAINT: 'neutral',
};

export const RETURNS_LIST = '/sales/returns-complaints';
export const caseHref = (id: string) => `${RETURNS_LIST}/${encodeURIComponent(id)}`;
export const creditNoteHref = (id: string) => `${RETURNS_LIST}/credit-notes/${encodeURIComponent(id)}`;
