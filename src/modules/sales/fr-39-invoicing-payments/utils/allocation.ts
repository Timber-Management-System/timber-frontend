/**
 * How a payment is spread over a customer's open invoices: the invoice the user started from
 * first, then oldest due date first (what accountants do by hand). People can change the amounts.
 */
import {
  invoiceBalance,
  roundLkr,
  type LedgerInvoice,
  type SalesLedger,
} from '../../../../shared/types/sales-ledger.ts';

export interface AllocationRow {
  invoice: LedgerInvoice;
  balance: number;
  amount: number;
}

export function suggestAllocations(
  ledger: Pick<SalesLedger, 'invoices' | 'payments' | 'creditNotes'>,
  customerCode: string,
  amount: number,
  firstInvoiceId?: string,
): AllocationRow[] {
  const rank = (i: LedgerInvoice) => (i.id === firstInvoiceId ? '0' : `1${i.dueDate}`);
  const open = ledger.invoices
    .filter((i) => i.customerCode === customerCode && invoiceBalance(i, ledger) > 0)
    .sort((a, b) => rank(a).localeCompare(rank(b)));
  let left = roundLkr(Math.max(0, amount));
  return open.map((invoice) => {
    const balance = invoiceBalance(invoice, ledger);
    const share = Math.min(left, balance);
    left = roundLkr(left - share);
    return { invoice, balance, amount: share };
  });
}

/** Problems with a set of allocations, as i18n keys (empty = fine). */
export function allocationProblems(rows: AllocationRow[], amount: number): string[] {
  const problems: string[] = [];
  const total = roundLkr(rows.reduce((s, r) => s + r.amount, 0));
  if (rows.some((r) => r.amount < 0 || r.amount > r.balance))
    problems.push('invoicing.errors.ALLOCATION_EXCEEDS_BALANCE');
  if (total > roundLkr(amount)) problems.push('invoicing.errors.OVER_ALLOCATED');
  return problems;
}

export const unallocated = (rows: AllocationRow[], amount: number) =>
  roundLkr(amount - rows.reduce((s, r) => s + r.amount, 0));
