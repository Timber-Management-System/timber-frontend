/**
 * Customer ledger shared by invoicing (FR-39), credit control (FR-40), returns & complaints (FR-41)
 * and the customer portal (FR-42). One shape and one set of calculations, so every screen shows the
 * same balance for the same customer.
 *
 * NOTE: the backend contract (docs/api/) is not published yet. These shapes are the frontend's
 * proposal. Amounts are LKR; volumes are m³.
 */

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD';
export type PaymentStatus = 'CLEARED' | 'PENDING_CLEARANCE' | 'BOUNCED';
export type InvoiceStatus = 'DRAFT' | 'ISSUED' | 'VOID';
/** Status shown to people: derived from the invoice, its payments and credit notes. */
export type InvoiceDisplayStatus = 'DRAFT' | 'UNPAID' | 'PART_PAID' | 'PAID' | 'OVERDUE' | 'VOID';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type PortalAccess = 'NONE' | 'INVITED' | 'ACTIVE' | 'SUSPENDED';

export interface LedgerCustomer {
  code: string;
  name: string;
  type: string;
  creditLimit: number;
  paymentTermsDays: number;
  /** Credit hold (FR-40): new orders and dispatches are blocked (BR-08). */
  onHold: boolean;
  holdReason?: string;
  contactName: string;
  contactEmail: string;
  phone: string;
  portalAccess: PortalAccess;
  portalInvitedAt?: string;
}

export interface InvoiceLine {
  description: string;
  species: string;
  grade: string;
  quantityM3: number;
  unitPrice: number;
}

export interface LedgerInvoice {
  id: string;
  number: string;
  customerCode: string;
  orderRef?: string;
  dispatchRef?: string;
  /** "YYYY-MM-DD". */
  issueDate: string;
  dueDate: string;
  lines: InvoiceLine[];
  /** VAT rate in percent (master data S-12.10). */
  taxRate: number;
  status: InvoiceStatus;
  voidReason?: string;
  createdBy: string;
}

export interface PaymentAllocation {
  invoiceId: string;
  amount: number;
}

export interface LedgerPayment {
  id: string;
  receiptNo: string;
  customerCode: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  /** Bank / cheque / card reference. */
  reference?: string;
  allocations: PaymentAllocation[];
  status: PaymentStatus;
  recordedBy: string;
  recordedAt: string;
}

export interface LedgerCreditNote {
  id: string;
  number: string;
  customerCode: string;
  invoiceId: string;
  caseId?: string;
  amount: number;
  reason: string;
  status: ApprovalStatus;
  requestedBy: string;
  decidedBy?: string;
  decisionNote?: string;
  createdAt: string;
}

export type OrderStatus = 'CONFIRMED' | 'IN_PRODUCTION' | 'READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';
export type DeliveryStatus = 'SCHEDULED' | 'IN_TRANSIT' | 'DELIVERED';

export interface LedgerDelivery {
  noteNo: string;
  date: string;
  vehicle: string;
  driver: string;
  status: DeliveryStatus;
  quantityM3: number;
  receivedBy?: string;
}

export interface LedgerOrder {
  ref: string;
  customerCode: string;
  date: string;
  /** Short product summary, e.g. "Teak planks 2×6, Grade A". */
  summary: string;
  quantityM3: number;
  /** Order value including VAT. */
  amount: number;
  status: OrderStatus;
  expectedDate?: string;
  invoiceId?: string;
  deliveries: LedgerDelivery[];
}

export interface CreditOverrideRequest {
  id: string;
  customerCode: string;
  orderRef: string;
  amount: number;
  reason: string;
  status: ApprovalStatus;
  requestedBy: string;
  requestedAt: string;
  decidedBy?: string;
  decisionNote?: string;
}

export type CaseType = 'RETURN' | 'COMPLAINT';
export type CaseCategory =
  'QUALITY' | 'WRONG_SIZE' | 'SHORT_DELIVERY' | 'DAMAGED' | 'LATE_DELIVERY' | 'BILLING' | 'OTHER';
export type CaseChannel = 'PHONE' | 'EMAIL' | 'PORTAL' | 'VISIT';
export type CaseStatus = 'OPEN' | 'INSPECTION' | 'AWAITING_APPROVAL' | 'RESOLVED' | 'REJECTED' | 'CLOSED';
export type ItemCondition = 'RESTOCK' | 'REGRADE' | 'WRITE_OFF';
export type ResolutionType = 'CREDIT_NOTE' | 'REPLACEMENT' | 'NO_ACTION';

export interface CaseItem {
  description: string;
  quantityM3: number;
  unitPrice: number;
}

export interface CaseInspection {
  acceptedM3: number;
  condition: ItemCondition;
  notes: string;
  inspectedBy: string;
  inspectedAt: string;
  /** FR-31 movement that put the accepted timber back into stock (restock, or re-grade once approved). */
  stockMovementId?: string;
}

export interface CaseResolution {
  type: ResolutionType;
  amount: number;
  creditNoteId?: string;
  note: string;
  requestedBy: string;
  status: ApprovalStatus;
  decidedBy?: string;
}

export interface CaseMessage {
  at: string;
  by: string;
  text: string;
  /** true = sent to / from the customer (shown in the portal); false = internal note. */
  external: boolean;
}

export interface LedgerCase {
  id: string;
  ref: string;
  type: CaseType;
  customerCode: string;
  invoiceId?: string;
  orderRef?: string;
  raisedAt: string;
  /** Target date to resolve (service level). */
  dueBy: string;
  channel: CaseChannel;
  category: CaseCategory;
  description: string;
  items: CaseItem[];
  status: CaseStatus;
  assignedTo?: string;
  inspection?: CaseInspection;
  resolution?: CaseResolution;
  messages: CaseMessage[];
}

export interface SalesLedger {
  customers: LedgerCustomer[];
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  creditNotes: LedgerCreditNote[];
  orders: LedgerOrder[];
  overrides: CreditOverrideRequest[];
  cases: LedgerCase[];
}

// ------------------------------------------------------------------------------------------------
// Calculations (pure). Amounts rounded to cents.
// ------------------------------------------------------------------------------------------------

export const roundLkr = (value: number) => Math.round(value * 100) / 100;

export function invoiceTotals(invoice: Pick<LedgerInvoice, 'lines' | 'taxRate'>) {
  const subtotal = roundLkr(invoice.lines.reduce((sum, l) => sum + l.quantityM3 * l.unitPrice, 0));
  const tax = roundLkr((subtotal * invoice.taxRate) / 100);
  return { subtotal, tax, total: roundLkr(subtotal + tax) };
}

/** Cleared payments allocated to the invoice. Cheques count only once cleared. */
export function invoicePaid(invoiceId: string, payments: LedgerPayment[]): number {
  return roundLkr(
    payments
      .filter((p) => p.status === 'CLEARED')
      .flatMap((p) => p.allocations)
      .filter((a) => a.invoiceId === invoiceId)
      .reduce((sum, a) => sum + a.amount, 0),
  );
}

export function invoiceCredited(invoiceId: string, creditNotes: LedgerCreditNote[]): number {
  return roundLkr(
    creditNotes.filter((c) => c.invoiceId === invoiceId && c.status === 'APPROVED').reduce((s, c) => s + c.amount, 0),
  );
}

export function invoiceBalance(invoice: LedgerInvoice, ledger: Pick<SalesLedger, 'payments' | 'creditNotes'>): number {
  if (invoice.status !== 'ISSUED') return 0;
  const { total } = invoiceTotals(invoice);
  return Math.max(
    0,
    roundLkr(total - invoicePaid(invoice.id, ledger.payments) - invoiceCredited(invoice.id, ledger.creditNotes)),
  );
}

/** Whole days past the due date (0 if not overdue). Dates are "YYYY-MM-DD". */
export function daysOverdue(dueDate: string, today: string): number {
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
  return Math.max(0, Math.round(day(today) - day(dueDate)));
}

export function invoiceDisplayStatus(
  invoice: LedgerInvoice,
  ledger: Pick<SalesLedger, 'payments' | 'creditNotes'>,
  today: string,
): InvoiceDisplayStatus {
  if (invoice.status === 'DRAFT') return 'DRAFT';
  if (invoice.status === 'VOID') return 'VOID';
  const balance = invoiceBalance(invoice, ledger);
  if (balance <= 0) return 'PAID';
  if (daysOverdue(invoice.dueDate, today) > 0) return 'OVERDUE';
  return balance < invoiceTotals(invoice).total ? 'PART_PAID' : 'UNPAID';
}

export const AGEING_BUCKETS = ['CURRENT', 'D1_30', 'D31_60', 'D61_90', 'D90_PLUS'] as const;
export type AgeingBucket = (typeof AGEING_BUCKETS)[number];

export function ageingBucket(days: number): AgeingBucket {
  if (days <= 0) return 'CURRENT';
  if (days <= 30) return 'D1_30';
  if (days <= 60) return 'D31_60';
  if (days <= 90) return 'D61_90';
  return 'D90_PLUS';
}

export interface CustomerPosition {
  customer: LedgerCustomer;
  outstanding: number;
  overdue: number;
  /** Confirmed orders not invoiced yet (count towards the credit limit, BR-08). */
  uninvoiced: number;
  oldestOverdueDays: number;
  ageing: Record<AgeingBucket, number>;
}

export function customerPosition(customer: LedgerCustomer, ledger: SalesLedger, today: string): CustomerPosition {
  const ageing = Object.fromEntries(AGEING_BUCKETS.map((b) => [b, 0])) as Record<AgeingBucket, number>;
  let outstanding = 0;
  let overdue = 0;
  let oldest = 0;
  for (const invoice of ledger.invoices.filter((i) => i.customerCode === customer.code)) {
    const balance = invoiceBalance(invoice, ledger);
    if (balance <= 0) continue;
    const days = daysOverdue(invoice.dueDate, today);
    outstanding += balance;
    if (days > 0) overdue += balance;
    oldest = Math.max(oldest, days);
    ageing[ageingBucket(days)] = roundLkr(ageing[ageingBucket(days)] + balance);
  }
  const uninvoiced = ledger.orders
    .filter((o) => o.customerCode === customer.code && !o.invoiceId && o.status !== 'CANCELLED')
    .reduce((s, o) => s + o.amount, 0);
  return {
    customer,
    outstanding: roundLkr(outstanding),
    overdue: roundLkr(overdue),
    uninvoiced: roundLkr(uninvoiced),
    oldestOverdueDays: oldest,
    ageing,
  };
}
