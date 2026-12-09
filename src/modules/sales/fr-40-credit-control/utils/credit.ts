/**
 * FR-40 credit control calculations (pure, no React, node-testable).
 *
 *   standing:   how each customer stands against BR-08 (on hold / over limit / near limit / overdue / ok)
 *   override:   whether an order needs a credit override (S-18.17) and why
 *   statement:  customer statement lines with a running balance (S-08.25)
 *
 * Relative `.ts` imports so `node --test` can run the tests without the Next.js path alias.
 */
import {
  availableCredit,
  checkCreditLimit,
  creditExposure,
  creditUsedPercent,
} from '../../../../business-rules/br-08-credit-limit/index.ts';
import { pass, type RuleResult } from '../../../../business-rules/rule-result.ts';
import {
  customerPosition,
  invoiceTotals,
  roundLkr,
  type CustomerPosition,
  type LedgerOrder,
  type SalesLedger,
} from '../../../../shared/types/sales-ledger.ts';

/** From this share of the limit (percent) the customer is shown as "near the limit". */
export const NEAR_LIMIT_PERCENT = 80;

export type CreditStanding = 'ON_HOLD' | 'OVER_LIMIT' | 'NEAR_LIMIT' | 'OVERDUE' | 'OK';
/** Most serious first: used for sorting so the customers that need action come first. */
export const STANDING_ORDER: CreditStanding[] = ['ON_HOLD', 'OVER_LIMIT', 'NEAR_LIMIT', 'OVERDUE', 'OK'];

export interface CreditRow extends CustomerPosition {
  exposure: number;
  available: number;
  usedPercent: number;
  standing: CreditStanding;
}

export function standingOf(position: CustomerPosition): CreditStanding {
  const { customer } = position;
  if (customer.onHold) return 'ON_HOLD';
  const credit = {
    creditLimit: customer.creditLimit,
    outstanding: position.outstanding,
    uninvoiced: position.uninvoiced,
  };
  const exposure = creditExposure(credit);
  if (exposure > customer.creditLimit) return 'OVER_LIMIT';
  if (customer.creditLimit > 0 && creditUsedPercent(credit) >= NEAR_LIMIT_PERCENT) return 'NEAR_LIMIT';
  if (position.overdue > 0) return 'OVERDUE';
  return 'OK';
}

export function creditRow(position: CustomerPosition): CreditRow {
  const credit = {
    creditLimit: position.customer.creditLimit,
    outstanding: position.outstanding,
    uninvoiced: position.uninvoiced,
  };
  return {
    ...position,
    exposure: creditExposure(credit),
    available: availableCredit(credit),
    usedPercent: creditUsedPercent(credit),
    standing: standingOf(position),
  };
}

/** Every customer's credit position, the ones that need action first. */
export function creditRows(ledger: SalesLedger, today: string): CreditRow[] {
  return ledger.customers
    .map((c) => creditRow(customerPosition(c, ledger, today)))
    .sort((a, b) => STANDING_ORDER.indexOf(a.standing) - STANDING_ORDER.indexOf(b.standing) || b.overdue - a.overdue);
}

/** Orders a credit override can be asked for: not invoiced, not cancelled, no open or approved request. */
export function overrideCandidates(ledger: SalesLedger, customerCode: string): LedgerOrder[] {
  return ledger.orders.filter(
    (o) =>
      o.customerCode === customerCode &&
      !o.invoiceId &&
      o.status !== 'CANCELLED' &&
      o.status !== 'DELIVERED' &&
      !ledger.overrides.some((r) => r.orderRef === o.ref && r.status !== 'REJECTED'),
  );
}

/**
 * BR-08 check for one order. The order is already counted in "uninvoiced", so it is taken out
 * of that figure and added back as the new amount.
 */
export function orderCreditCheck(ledger: SalesLedger, order: LedgerOrder, today: string): RuleResult {
  const customer = ledger.customers.find((c) => c.code === order.customerCode);
  if (!customer) return pass();
  const position = customerPosition(customer, ledger, today);
  return checkCreditLimit({
    creditLimit: customer.creditLimit,
    outstanding: position.outstanding,
    uninvoiced: roundLkr(position.uninvoiced - order.amount),
    newAmount: order.amount,
    onHold: customer.onHold,
  });
}

// ------------------------------------------------------------------------------------------------
// Customer statement (S-08.25)
// ------------------------------------------------------------------------------------------------

export type StatementKind = 'INVOICE' | 'PAYMENT' | 'CREDIT_NOTE';

export interface StatementLine {
  date: string;
  kind: StatementKind;
  ref: string;
  /** Invoice the line belongs to (payments: the invoices it was applied to). */
  detail: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface Statement {
  from: string;
  to: string;
  opening: number;
  lines: StatementLine[];
  closing: number;
  totalDebit: number;
  totalCredit: number;
}

/**
 * Issued invoices are debits; cleared payments (including money kept on account) and approved
 * credit notes are credits. Drafts, void invoices, uncleared and bounced cheques are left out.
 * Dates are "YYYY-MM-DD"; `from` and `to` are inclusive.
 */
export function customerStatement(ledger: SalesLedger, customerCode: string, from: string, to: string): Statement {
  const numberOf = (id: string) => ledger.invoices.find((i) => i.id === id)?.number ?? id;
  const all: Omit<StatementLine, 'balance'>[] = [
    ...ledger.invoices
      .filter((i) => i.customerCode === customerCode && i.status === 'ISSUED')
      .map((i) => ({
        date: i.issueDate,
        kind: 'INVOICE' as const,
        ref: i.number,
        detail: i.orderRef ?? '',
        debit: invoiceTotals(i).total,
        credit: 0,
      })),
    ...ledger.payments
      .filter((p) => p.customerCode === customerCode && p.status === 'CLEARED')
      .map((p) => ({
        date: p.date,
        kind: 'PAYMENT' as const,
        ref: p.receiptNo,
        detail: p.allocations.map((a) => numberOf(a.invoiceId)).join(', '),
        debit: 0,
        credit: p.amount,
      })),
    ...ledger.creditNotes
      .filter((c) => c.customerCode === customerCode && c.status === 'APPROVED')
      .map((c) => ({
        date: c.createdAt.slice(0, 10),
        kind: 'CREDIT_NOTE' as const,
        ref: c.number,
        detail: numberOf(c.invoiceId),
        debit: 0,
        credit: c.amount,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date) || b.debit - a.debit);

  const opening = roundLkr(all.filter((l) => l.date < from).reduce((s, l) => s + l.debit - l.credit, 0));
  let balance = opening;
  const lines = all
    .filter((l) => l.date >= from && l.date <= to)
    .map((l) => {
      balance = roundLkr(balance + l.debit - l.credit);
      return { ...l, balance };
    });
  return {
    from,
    to,
    opening,
    lines,
    closing: balance,
    totalDebit: roundLkr(lines.reduce((s, l) => s + l.debit, 0)),
    totalCredit: roundLkr(lines.reduce((s, l) => s + l.credit, 0)),
  };
}
