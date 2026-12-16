/**
 * FR-39 invoices and payments API (sequence diagrams H "Generate invoice / Record payment" and
 * J "Record payment"). Components call these functions, never fetch.
 *
 * Backend: GET /sales/ledger, GET /sales/invoices/vat-rate, POST /sales/invoices (+ /{id}/issue, /{id}/void),
 * POST /sales/payments (+ /{id}/clear, /{id}/bounce). Ids are strings; amounts LKR.
 *
 * Mock mode works on the shared customer ledger (src/shared/lib/mock/sales-ledger.mock.ts), so
 * credit control (FR-40), returns (FR-41) and the customer portal (FR-42) see the same balances.
 * Issued invoices are never deleted or edited (BR-09): they are voided with a reason or corrected
 * with a credit note (FR-41).
 */
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError } from '@/shared/lib/mock-store';
import { nextNumber, readLedger, updateLedger, VAT_RATE } from '@/shared/lib/mock/sales-ledger.mock';

/** VAT % used until the backend's rate (finance settings) has loaded, and in mock mode. */
export const CURRENT_VAT_RATE = VAT_RATE;
import {
  invoiceBalance,
  roundLkr,
  type InvoiceLine,
  type LedgerInvoice,
  type LedgerPayment,
  type PaymentAllocation,
  type PaymentMethod,
  type SalesLedger,
} from '@/shared/types/sales-ledger';

const ENDPOINT = '/sales/invoices';
const PAYMENTS = '/sales/payments';

/** Error codes the backend (and the mock) answer with; each has an invoicing.errors.<code> message. */
export const INVOICING_ERROR_CODES = [
  'UNKNOWN_CUSTOMER',
  'UNKNOWN_ORDER',
  'ORDER_CUSTOMER_MISMATCH',
  'ORDER_NOT_READY',
  'ORDER_ALREADY_INVOICED',
  'INVALID_INPUT',
  'OVER_ALLOCATED',
  'ALLOCATION_EXCEEDS_BALANCE',
  'REFERENCE_REQUIRED',
  'HAS_PAYMENTS',
  'HAS_CREDIT_NOTES',
  'REASON_REQUIRED',
  'NOT_EDITABLE',
  'NOT_FOUND',
] as const;
export type InvoicingErrorCode = (typeof INVOICING_ERROR_CODES)[number];

/** VAT % applied to new invoices (finance settings, master data S-12.10). */
export async function getVatRate(): Promise<number> {
  if (!USE_MOCK_API) return (await api.get<{ vatRatePct: number }>(`${ENDPOINT}/vat-rate`)).vatRatePct;
  await mockDelay();
  return VAT_RATE;
}

/** Everything the invoices & payments page needs, in one call. */
export type InvoicingData = SalesLedger;

export async function loadInvoicing(): Promise<InvoicingData> {
  if (!USE_MOCK_API) return api.get<InvoicingData>('/sales/ledger');
  await mockDelay();
  return readLedger();
}

export interface NewInvoiceInput {
  customerCode: string;
  orderRef?: string;
  issueDate: string;
  lines: InvoiceLine[];
}

/** Orders that are ready or dispatched but not invoiced yet (the normal way to start an invoice). */
export function invoiceableOrders(ledger: SalesLedger) {
  return ledger.orders.filter(
    (o) => !o.invoiceId && (o.status === 'READY' || o.status === 'DISPATCHED' || o.status === 'DELIVERED'),
  );
}

/** Generate invoice (with taxes). `issue: false` keeps it as a draft for checking first. */
export async function createInvoice(input: NewInvoiceInput, issue: boolean): Promise<LedgerInvoice> {
  if (!USE_MOCK_API) return api.post<LedgerInvoice>(ENDPOINT, { ...input, issue });
  await mockDelay();
  return updateLedger((ledger) => {
    if (input.orderRef && ledger.orders.find((o) => o.ref === input.orderRef)?.invoiceId) {
      throw new MockApiError('ORDER_ALREADY_INVOICED', 409);
    }
    const customer = ledger.customers.find((c) => c.code === input.customerCode);
    if (!customer) throw new MockApiError('NOT_FOUND', 404);
    const number = nextNumber(
      ledger.invoices.map((i) => i.number),
      'INV',
    );
    const invoice: LedgerInvoice = {
      id: `inv-${number.split('-').pop()}`,
      number,
      customerCode: input.customerCode,
      orderRef: input.orderRef,
      issueDate: input.issueDate,
      dueDate: addDays(input.issueDate, customer.paymentTermsDays),
      lines: input.lines,
      taxRate: VAT_RATE,
      status: issue ? 'ISSUED' : 'DRAFT',
      createdBy: 'You',
    };
    ledger.invoices.unshift(invoice);
    const order = ledger.orders.find((o) => o.ref === input.orderRef);
    if (order) order.invoiceId = invoice.id;
    return invoice;
  });
}

/** Issue a draft: from now on it can only be voided or credited, never edited (BR-09). */
export async function issueInvoice(id: string): Promise<LedgerInvoice> {
  if (!USE_MOCK_API) return api.post<LedgerInvoice>(`${ENDPOINT}/${id}/issue`);
  await mockDelay();
  return updateLedger((ledger) => {
    const invoice = ledger.invoices.find((i) => i.id === id);
    if (!invoice) throw new MockApiError('NOT_FOUND', 404);
    if (invoice.status !== 'DRAFT') throw new MockApiError('NOT_EDITABLE', 409);
    const customer = ledger.customers.find((c) => c.code === invoice.customerCode);
    invoice.status = 'ISSUED';
    invoice.issueDate = companyToday();
    invoice.dueDate = addDays(invoice.issueDate, customer?.paymentTermsDays ?? 30);
    return invoice;
  });
}

/** Void an issued invoice that has no payments, with a logged reason (BR-09). Accountant only. */
export async function voidInvoice(id: string, reason: string): Promise<LedgerInvoice> {
  if (!USE_MOCK_API) return api.post<LedgerInvoice>(`${ENDPOINT}/${id}/void`, { reason });
  await mockDelay();
  if (!checkAdjustmentReason(reason).ok) throw new MockApiError('REASON_REQUIRED', 422);
  return updateLedger((ledger) => {
    const invoice = ledger.invoices.find((i) => i.id === id);
    if (!invoice) throw new MockApiError('NOT_FOUND', 404);
    if (invoice.status === 'VOID') throw new MockApiError('NOT_EDITABLE', 409);
    const paid = ledger.payments.some((p) => p.status !== 'BOUNCED' && p.allocations.some((a) => a.invoiceId === id));
    if (paid) throw new MockApiError('HAS_PAYMENTS', 409);
    invoice.status = 'VOID';
    invoice.voidReason = reason;
    const order = ledger.orders.find((o) => o.invoiceId === id);
    if (order) order.invoiceId = undefined;
    return invoice;
  });
}

export interface PaymentInput {
  customerCode: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  allocations: PaymentAllocation[];
}

/** Needs a reference for anything but cash, so the bank statement can be matched. */
export const needsReference = (method: PaymentMethod) => method !== 'CASH';

/**
 * Record a payment and allocate it to invoices (diagram J: validate amount & approval → update
 * ledger & invoice → log). Cheques stay "pending clearance" and don't reduce the balance until cleared.
 */
export async function recordPayment(input: PaymentInput): Promise<LedgerPayment> {
  if (!USE_MOCK_API) return api.post<LedgerPayment>(PAYMENTS, input);
  await mockDelay();
  if (needsReference(input.method) && !input.reference?.trim()) throw new MockApiError('REFERENCE_REQUIRED', 422);
  return updateLedger((ledger) => {
    const allocated = roundLkr(input.allocations.reduce((s, a) => s + a.amount, 0));
    if (allocated > roundLkr(input.amount)) throw new MockApiError('OVER_ALLOCATED', 422);
    for (const a of input.allocations) {
      const invoice = ledger.invoices.find((i) => i.id === a.invoiceId);
      if (!invoice || a.amount > invoiceBalance(invoice, ledger))
        throw new MockApiError('ALLOCATION_EXCEEDS_BALANCE', 422);
    }
    const receiptNo = nextNumber(
      ledger.payments.map((p) => p.receiptNo),
      'RCT',
    );
    const payment: LedgerPayment = {
      id: `rct-${receiptNo.split('-').pop()}`,
      receiptNo,
      ...input,
      allocations: input.allocations.filter((a) => a.amount > 0),
      status: input.method === 'CHEQUE' ? 'PENDING_CLEARANCE' : 'CLEARED',
      recordedBy: 'You',
      recordedAt: new Date().toISOString(),
    };
    ledger.payments.unshift(payment);
    return payment;
  });
}

/** Mark a cheque cleared (counts towards the invoice) or bounced (balance stays open). */
export async function setChequeStatus(id: string, status: 'CLEARED' | 'BOUNCED'): Promise<LedgerPayment> {
  if (!USE_MOCK_API) return api.post<LedgerPayment>(`${PAYMENTS}/${id}/${status === 'CLEARED' ? 'clear' : 'bounce'}`);
  await mockDelay();
  return updateLedger((ledger) => {
    const payment = ledger.payments.find((p) => p.id === id);
    if (!payment) throw new MockApiError('NOT_FOUND', 404);
    if (payment.status !== 'PENDING_CLEARANCE') throw new MockApiError('NOT_EDITABLE', 409);
    payment.status = status;
    return payment;
  });
}

/** The i18n key for a failed save: the code's own message when there is one, else the generic one. */
export function invoicingErrorKey(error: unknown): string {
  const code = error instanceof MockApiError ? error.code : error instanceof ApiError ? error.code : undefined;
  return code && (INVOICING_ERROR_CODES as readonly string[]).includes(code)
    ? `invoicing.errors.${code}`
    : 'common.saveError';
}
