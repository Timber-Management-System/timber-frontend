/**
 * FR-41 returns & complaints rules (pure, node-testable; relative `.ts` imports on purpose).
 *
 *   Case flow:  raised → (goods inspected) → resolution proposed → approved (BR-07) → resolved → closed
 *   A credit note, a replacement, or any write-off / re-grade of returned stock needs approval.
 *   Cases are never deleted (BR-09): a claim that isn't valid is rejected with a reason.
 */
import {
  invoiceTotals,
  roundLkr,
  type CaseCategory,
  type CaseItem,
  type ItemCondition,
  type LedgerCase,
  type LedgerCreditNote,
  type LedgerInvoice,
  type ResolutionType,
} from '../../../../shared/types/sales-ledger.ts';

/** Days the team has to resolve a case (service level), by type. */
export const CASE_SLA_DAYS = { RETURN: 7, COMPLAINT: 7 } as const;

/** Statuses where the case is still being worked on. */
export const ACTIVE_STATUSES = ['OPEN', 'INSPECTION', 'AWAITING_APPROVAL'] as const;

export const isActive = (c: Pick<LedgerCase, 'status'>) => (ACTIVE_STATUSES as readonly string[]).includes(c.status);

/** Past the target date and still being worked on. */
export function isLate(c: Pick<LedgerCase, 'status' | 'dueBy'>, today: string): boolean {
  return isActive(c) && c.dueBy < today;
}

/** What the team should do next, used for the "next step" hint on the register and case page. */
export type NextStep = 'INSPECT' | 'RESOLVE' | 'APPROVE' | 'CLOSE' | 'NONE';

export function nextStep(c: Pick<LedgerCase, 'status'>): NextStep {
  switch (c.status) {
    case 'INSPECTION':
      return 'INSPECT';
    case 'OPEN':
      return 'RESOLVE';
    case 'AWAITING_APPROVAL':
      return 'APPROVE';
    case 'RESOLVED':
    case 'REJECTED':
      return 'CLOSE';
    default:
      return 'NONE';
  }
}

/** BR-07: credit notes, replacements and write-off / re-grade of returned stock need approval. */
export function resolutionNeedsApproval(type: ResolutionType, condition?: ItemCondition): boolean {
  if (type === 'CREDIT_NOTE' || type === 'REPLACEMENT') return true;
  return condition === 'WRITE_OFF' || condition === 'REGRADE';
}

/** Value of the returned goods: accepted m³ (or the claimed m³ if not inspected) × price, plus VAT. */
export function suggestedCredit(c: Pick<LedgerCase, 'items' | 'inspection'>, taxRate: number): number {
  const claimed = c.items.reduce((s, i) => s + i.quantityM3, 0);
  if (claimed <= 0) return 0;
  const value = c.items.reduce((s, i) => s + i.quantityM3 * i.unitPrice, 0);
  const share = c.inspection ? Math.min(1, c.inspection.acceptedM3 / claimed) : 1;
  return roundLkr(value * share * (1 + taxRate / 100));
}

/** Most that can still be credited on an invoice: its total less credit notes already approved or waiting. */
export function creditableAmount(
  invoice: Pick<LedgerInvoice, 'id' | 'lines' | 'taxRate'>,
  creditNotes: LedgerCreditNote[],
): number {
  const used = creditNotes
    .filter((n) => n.invoiceId === invoice.id && n.status !== 'REJECTED')
    .reduce((s, n) => s + n.amount, 0);
  return Math.max(0, roundLkr(invoiceTotals(invoice).total - used));
}

/** Items picked for a return must be on the invoice, with a quantity above 0 and not more than invoiced. */
export function returnItemProblems(items: CaseItem[], invoice: Pick<LedgerInvoice, 'lines'>): string[] {
  const problems: string[] = [];
  if (items.length === 0) problems.push('returns.errors.NO_ITEMS');
  for (const item of items) {
    const line = invoice.lines.find((l) => l.description === item.description);
    if (!line || item.quantityM3 <= 0 || item.quantityM3 > line.quantityM3) {
      problems.push('returns.errors.BAD_QUANTITY');
      break;
    }
  }
  return problems;
}

// ------------------------------------------------------------------------------------------------
// Complaint analysis (S-23.8)
// ------------------------------------------------------------------------------------------------

const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

export interface CaseAnalysis {
  total: number;
  active: number;
  late: number;
  returns: number;
  complaints: number;
  /** Average days from raised to resolved / closed, for finished cases. */
  avgDaysToResolve: number;
  /** Approved credit notes linked to cases, LKR. */
  credited: number;
  byCategory: { category: CaseCategory; count: number }[];
  byCustomer: { customerCode: string; count: number; credited: number }[];
}

export function analyseCases(
  cases: LedgerCase[],
  creditNotes: LedgerCreditNote[],
  today: string,
  /** Only cases raised on or after this date ("YYYY-MM-DD"). */
  since = '0000-01-01',
): CaseAnalysis {
  const inPeriod = cases.filter((c) => c.raisedAt.slice(0, 10) >= since);
  const caseCredit = (c: LedgerCase) =>
    creditNotes.filter((n) => n.caseId === c.id && n.status === 'APPROVED').reduce((s, n) => s + n.amount, 0);
  const finished = inPeriod.filter((c) => !isActive(c));
  // Without a resolved-at stamp the target date is the best proxy, capped at today.
  const daysTaken = finished.map((c) =>
    Math.max(0, dayNumber(c.dueBy < today ? c.dueBy : today) - dayNumber(c.raisedAt.slice(0, 10))),
  );

  const byCategory = new Map<CaseCategory, number>();
  const byCustomer = new Map<string, { count: number; credited: number }>();
  for (const c of inPeriod) {
    byCategory.set(c.category, (byCategory.get(c.category) ?? 0) + 1);
    const row = byCustomer.get(c.customerCode) ?? { count: 0, credited: 0 };
    row.count += 1;
    row.credited = roundLkr(row.credited + caseCredit(c));
    byCustomer.set(c.customerCode, row);
  }

  return {
    total: inPeriod.length,
    active: inPeriod.filter(isActive).length,
    late: inPeriod.filter((c) => isLate(c, today)).length,
    returns: inPeriod.filter((c) => c.type === 'RETURN').length,
    complaints: inPeriod.filter((c) => c.type === 'COMPLAINT').length,
    avgDaysToResolve: daysTaken.length
      ? Math.round((daysTaken.reduce((s, d) => s + d, 0) / daysTaken.length) * 10) / 10
      : 0,
    credited: roundLkr(inPeriod.reduce((s, c) => s + caseCredit(c), 0)),
    byCategory: [...byCategory.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
    byCustomer: [...byCustomer.entries()]
      .map(([customerCode, v]) => ({ customerCode, ...v }))
      .sort((a, b) => b.count - a.count || b.credited - a.credited),
  };
}
