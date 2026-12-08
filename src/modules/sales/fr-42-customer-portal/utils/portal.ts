/**
 * FR-42 customer portal (WR-09): what one customer may see of the sales ledger. Pure, node-testable
 * (relative `.ts` imports on purpose).
 *
 * The backend must apply the same scoping: a customer only ever receives their own records, without
 * drafts, internal notes, unapproved credit notes or anything about other customers.
 */
import {
  invoiceBalance,
  invoiceDisplayStatus,
  invoiceTotals,
  roundLkr,
  type InvoiceDisplayStatus,
  type LedgerCase,
  type LedgerCreditNote,
  type LedgerCustomer,
  type LedgerDelivery,
  type LedgerInvoice,
  type LedgerOrder,
  type LedgerPayment,
  type OrderStatus,
  type SalesLedger,
} from '../../../../shared/types/sales-ledger.ts';

/** The customer's own view of their account. */
export interface PortalAccount {
  customer: Pick<
    LedgerCustomer,
    'code' | 'name' | 'type' | 'creditLimit' | 'paymentTermsDays' | 'onHold' | 'contactName' | 'contactEmail' | 'phone'
  >;
  orders: LedgerOrder[];
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  creditNotes: LedgerCreditNote[];
  cases: LedgerCase[];
}

export function findCustomerByEmail(ledger: SalesLedger, email: string): LedgerCustomer | undefined {
  const wanted = email.trim().toLowerCase();
  return ledger.customers.find((c) => c.contactEmail.toLowerCase() === wanted);
}

/** Only this customer's records, with everything internal taken out. */
export function scopeLedger(ledger: SalesLedger, customerCode: string): PortalAccount | null {
  const c = ledger.customers.find((x) => x.code === customerCode);
  if (!c) return null;
  const own = <T extends { customerCode: string }>(rows: T[]) => rows.filter((r) => r.customerCode === customerCode);
  return {
    customer: {
      code: c.code,
      name: c.name,
      type: c.type,
      creditLimit: c.creditLimit,
      paymentTermsDays: c.paymentTermsDays,
      onHold: c.onHold,
      contactName: c.contactName,
      contactEmail: c.contactEmail,
      phone: c.phone,
    },
    orders: own(ledger.orders),
    // Drafts are not sent yet; void invoices stay visible so the customer's records match ours.
    invoices: own(ledger.invoices).filter((i) => i.status !== 'DRAFT'),
    payments: own(ledger.payments).map((p) => ({ ...p, recordedBy: '' })),
    creditNotes: own(ledger.creditNotes)
      .filter((n) => n.status === 'APPROVED')
      .map((n) => ({ ...n, requestedBy: '', decidedBy: undefined, decisionNote: undefined })),
    cases: own(ledger.cases).map((x) => ({
      ...x,
      assignedTo: undefined,
      inspection: undefined,
      resolution:
        x.resolution?.status === 'APPROVED' ? { ...x.resolution, requestedBy: '', decidedBy: undefined } : undefined,
      messages: x.messages.filter((m) => m.external),
    })),
  };
}

/** Order tracking steps shown to the customer (S-24.4). */
export const ORDER_STEPS: Exclude<OrderStatus, 'CANCELLED'>[] = [
  'CONFIRMED',
  'IN_PRODUCTION',
  'READY',
  'DISPATCHED',
  'DELIVERED',
];

export function orderStepIndex(status: OrderStatus): number {
  return status === 'CANCELLED' ? -1 : ORDER_STEPS.indexOf(status);
}

export interface PortalInvoiceRow {
  invoice: LedgerInvoice;
  total: number;
  balance: number;
  status: InvoiceDisplayStatus;
}

export function invoiceRows(account: PortalAccount, today: string): PortalInvoiceRow[] {
  const ledger = { payments: account.payments, creditNotes: account.creditNotes };
  return account.invoices.map((invoice) => ({
    invoice,
    total: invoiceTotals(invoice).total,
    balance: invoiceBalance(invoice, ledger),
    status: invoiceDisplayStatus(invoice, ledger, today),
  }));
}

export interface PortalSummary {
  balance: number;
  overdue: number;
  overdueCount: number;
  openOrders: number;
  /** Next delivery that is scheduled or on the way, if any. */
  nextDelivery?: LedgerDelivery & { orderRef: string };
  openCases: number;
}

export function portalSummary(account: PortalAccount, today: string): PortalSummary {
  const rows = invoiceRows(account, today);
  const overdue = rows.filter((r) => r.status === 'OVERDUE');
  const upcoming = account.orders
    .flatMap((o) => o.deliveries.map((d) => ({ ...d, orderRef: o.ref })))
    .filter((d) => d.status !== 'DELIVERED')
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    balance: roundLkr(rows.reduce((s, r) => s + r.balance, 0)),
    overdue: roundLkr(overdue.reduce((s, r) => s + r.balance, 0)),
    overdueCount: overdue.length,
    openOrders: account.orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length,
    nextDelivery: upcoming[0],
    openCases: account.cases.filter((c) => c.status !== 'CLOSED' && c.status !== 'REJECTED').length,
  };
}

/** Every delivery note across the customer's orders, newest first (S-08.15). */
export function deliveryRows(account: PortalAccount) {
  return account.orders
    .flatMap((o) => o.deliveries.map((d) => ({ ...d, orderRef: o.ref, summary: o.summary })))
    .sort((a, b) => b.date.localeCompare(a.date));
}
