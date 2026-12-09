import type { AgeingBucket, InvoiceDisplayStatus } from '@/shared/types/sales-ledger';

type Tone = 'ok' | 'warn' | 'crit' | 'neutral';

export const STATUS_TONE: Record<InvoiceDisplayStatus, Tone> = {
  DRAFT: 'neutral',
  UNPAID: 'neutral',
  PART_PAID: 'warn',
  PAID: 'ok',
  OVERDUE: 'crit',
  VOID: 'neutral',
};

export const BUCKET_TONE: Record<AgeingBucket, Tone | undefined> = {
  CURRENT: undefined,
  D1_30: 'warn',
  D31_60: 'warn',
  D61_90: 'crit',
  D90_PLUS: 'crit',
};

export const REPORT_HREF = '/reports/sales-receivables';
export const customerHref = (code: string) => `${REPORT_HREF}/${encodeURIComponent(code)}`;
/** Printable statement and credit position live in credit control (FR-40, S-08.25). */
export const statementHref = (code: string) => `/sales/credit-control/${encodeURIComponent(code)}`;
