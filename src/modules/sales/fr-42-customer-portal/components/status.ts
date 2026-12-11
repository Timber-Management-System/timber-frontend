import type { BadgeTone } from '@/shared/components/ui/Badge';
import type {
  CaseStatus,
  DeliveryStatus,
  InvoiceDisplayStatus,
  OrderStatus,
  PortalAccess,
} from '@/shared/types/sales-ledger';

export const ORDER_TONE: Record<OrderStatus, BadgeTone> = {
  CONFIRMED: 'neutral',
  IN_PRODUCTION: 'warn',
  READY: 'warn',
  DISPATCHED: 'warn',
  DELIVERED: 'ok',
  CANCELLED: 'neutral',
};

export const DELIVERY_TONE: Record<DeliveryStatus, BadgeTone> = {
  SCHEDULED: 'neutral',
  IN_TRANSIT: 'warn',
  DELIVERED: 'ok',
};

export const INVOICE_TONE: Record<InvoiceDisplayStatus, BadgeTone> = {
  DRAFT: 'neutral',
  UNPAID: 'warn',
  PART_PAID: 'warn',
  PAID: 'ok',
  OVERDUE: 'crit',
  VOID: 'neutral',
};

/** What the customer sees: fewer, plainer steps than the staff view. */
export const CASE_TONE: Record<CaseStatus, BadgeTone> = {
  OPEN: 'warn',
  INSPECTION: 'warn',
  AWAITING_APPROVAL: 'warn',
  RESOLVED: 'ok',
  REJECTED: 'neutral',
  CLOSED: 'neutral',
};

export const ACCESS_TONE: Record<PortalAccess, BadgeTone> = {
  NONE: 'neutral',
  INVITED: 'warn',
  ACTIVE: 'ok',
  SUSPENDED: 'crit',
};

export const orderHref = (ref: string) => `/portal/orders/${encodeURIComponent(ref)}`;
export const portalInvoiceHref = (id: string) => `/portal/invoices/${encodeURIComponent(id)}`;
