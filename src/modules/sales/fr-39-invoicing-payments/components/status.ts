import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { InvoiceDisplayStatus, PaymentStatus } from '@/shared/types/sales-ledger';

export const INVOICE_TONE: Record<InvoiceDisplayStatus, BadgeTone> = {
  DRAFT: 'neutral',
  UNPAID: 'warn',
  PART_PAID: 'warn',
  PAID: 'ok',
  OVERDUE: 'crit',
  VOID: 'neutral',
};

export const PAYMENT_TONE: Record<PaymentStatus, BadgeTone> = {
  CLEARED: 'ok',
  PENDING_CLEARANCE: 'warn',
  BOUNCED: 'crit',
};

export const invoiceHref = (id: string) => `/sales/invoicing-payments/invoices/${encodeURIComponent(id)}`;
export const receiptHref = (id: string) => `/sales/invoicing-payments/receipts/${encodeURIComponent(id)}`;
