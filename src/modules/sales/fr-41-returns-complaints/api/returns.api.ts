/**
 * FR-41 returns & complaints API. Components call these functions, never fetch.
 *
 * Mock mode works on the shared customer ledger (src/shared/lib/mock/sales-ledger.mock.ts): an
 * approved credit note lowers the invoice balance on invoices & payments (FR-39), credit control
 * (FR-40) and the customer portal (FR-42) straight away.
 *
 * Backend (timber-backend, lk.timbertrack.sales.fr41_returns_complaints); every call returns the case:
 *   GET  /sales/ledger                         customer ledger with the cases
 *   POST /sales/cases                          raise a return or complaint
 *   POST /sales/cases/{id}/inspection          yard inspection
 *   POST /sales/cases/{id}/resolution          propose a resolution (credit note raised as pending)
 *   POST /sales/cases/{id}/resolution/decision approve / reject (not the proposer, BR-07)
 *   POST /sales/cases/{id}/messages            reply to the customer or internal note
 *   POST /sales/cases/{id}/reject              reject the claim with a reason
 *   POST /sales/cases/{id}/close               close a resolved or rejected case
 *
 * Stock (FR-31): accepted timber in RESTOCK condition goes back into stock when the inspection is
 * saved; RE-GRADE goes back as grade C once the write-off / re-grade is approved (BR-07); WRITE-OFF
 * never re-enters stock. Each receipt is a posted ledger movement, so BR-05 and BR-09 hold.
 */
import { checkCanApprove } from '@/business-rules/br-07-approvals';
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { postReturnReceipt } from '@/modules/inventory/fr-31-stock-movements';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError } from '@/shared/lib/mock-store';
import { nextNumber, readLedger, updateLedger } from '@/shared/lib/mock/sales-ledger.mock';
import type {
  CaseCategory,
  CaseChannel,
  CaseItem,
  CaseType,
  ItemCondition,
  LedgerCase,
  LedgerCreditNote,
  ResolutionType,
  SalesLedger,
} from '@/shared/types/sales-ledger';

import { CASE_SLA_DAYS, creditableAmount, resolutionNeedsApproval, returnItemProblems } from '../utils/cases';

const ENDPOINT = '/sales/cases';

export type ReturnsErrorCode =
  | 'REASON_REQUIRED'
  | 'TEXT_REQUIRED'
  | 'NO_ITEMS'
  | 'BAD_QUANTITY'
  | 'ACCEPTED_TOO_HIGH'
  | 'AMOUNT_TOO_HIGH'
  | 'AMOUNT_REQUIRED'
  | 'INVOICE_REQUIRED'
  | 'WRONG_INVOICE'
  | 'UNKNOWN_CUSTOMER'
  | 'WRONG_STATUS'
  | 'SELF_APPROVAL'
  | 'NOT_AN_APPROVER'
  | 'NOT_FOUND';

/** The person acting, as the backend will read it from the session. */
export interface Actor {
  id: string;
  name: string;
}

export async function loadReturns(): Promise<SalesLedger> {
  if (!USE_MOCK_API) return api.get<SalesLedger>('/sales/ledger');
  await mockDelay();
  return readLedger();
}

const fail = (code: ReturnsErrorCode, status = 422): never => {
  throw new MockApiError(code, status);
};

function findCase(ledger: SalesLedger, id: string): LedgerCase {
  return ledger.cases.find((c) => c.id === id) ?? fail('NOT_FOUND', 404);
}

function requireStatus(c: LedgerCase, ...allowed: LedgerCase['status'][]) {
  if (!allowed.includes(c.status)) fail('WRONG_STATUS', 409);
}

export interface NewCaseInput {
  type: CaseType;
  customerCode: string;
  invoiceId?: string;
  category: CaseCategory;
  channel: CaseChannel;
  description: string;
  items: CaseItem[];
  /** Goods to be checked by the yard before anything is decided. Always true for returns. */
  needsInspection: boolean;
}

/** S-18.18 New complaint and S-23.3 New return. */
export async function createCase(input: NewCaseInput, by: Actor): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(ENDPOINT, input);
  await mockDelay();
  if (input.description.trim().length < 5) fail('TEXT_REQUIRED');
  return updateLedger((ledger) => {
    const invoice = input.invoiceId ? ledger.invoices.find((i) => i.id === input.invoiceId) : undefined;
    if (input.invoiceId && (invoice?.customerCode !== input.customerCode || invoice.status !== 'ISSUED')) {
      fail('WRONG_INVOICE');
    }
    if (input.type === 'RETURN') {
      if (!invoice) fail('INVOICE_REQUIRED');
      const problems = returnItemProblems(input.items, invoice!);
      if (problems.length) fail(problems[0].split('.').pop() as ReturnsErrorCode);
    }
    const today = companyToday();
    const ref = nextNumber(
      ledger.cases.map((c) => c.ref),
      'RC',
      3,
    );
    const created: LedgerCase = {
      id: `case-${ref.split('-').pop()}`,
      ref,
      type: input.type,
      customerCode: input.customerCode,
      invoiceId: invoice?.id,
      orderRef: invoice?.orderRef,
      raisedAt: new Date().toISOString(),
      dueBy: addDays(today, CASE_SLA_DAYS[input.type]),
      channel: input.channel,
      category: input.category,
      description: input.description.trim(),
      items: input.items,
      status: input.type === 'RETURN' || input.needsInspection ? 'INSPECTION' : 'OPEN',
      assignedTo: by.name,
      messages: [],
    };
    ledger.cases.unshift(created);
    return created;
  });
}

export interface InspectionInput {
  acceptedM3: number;
  condition: ItemCondition;
  notes: string;
}

/** S-23.4 Return inspection (yard, on a phone): how much came back and in what condition. */
export async function recordInspection(id: string, input: InspectionInput, by: Actor): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/inspection`, input);
  await mockDelay();
  const saved = updateLedger((ledger) => {
    const c = findCase(ledger, id);
    requireStatus(c, 'INSPECTION');
    const claimed = c.items.reduce((s, i) => s + i.quantityM3, 0);
    if (!(input.acceptedM3 >= 0) || (claimed > 0 && input.acceptedM3 > claimed + 1e-9)) fail('ACCEPTED_TOO_HIGH');
    c.inspection = {
      acceptedM3: input.acceptedM3,
      condition: input.condition,
      notes: input.notes.trim(),
      inspectedBy: by.name,
      inspectedAt: new Date().toISOString(),
    };
    c.status = 'OPEN';
    return c;
  });
  return input.condition === 'RESTOCK' ? restock(saved, null, by.name) : saved;
}

/** Puts the accepted timber of a case back into stock (FR-31) and remembers the movement on the case. */
function restock(c: LedgerCase, grade: string | null, by: string): LedgerCase {
  const accepted = c.inspection?.acceptedM3 ?? 0;
  if (!c.inspection || c.inspection.stockMovementId || !(accepted > 0)) return c;
  const movement = postReturnReceipt({
    reference: c.ref,
    description: c.items[0]?.description ?? c.ref,
    qtyM3: accepted,
    grade,
    by,
    reason: grade ? `Customer return, re-graded to ${grade}` : 'Customer return, back to stock',
  });
  if (!movement) return c;
  return updateLedger((ledger) => {
    const stored = findCase(ledger, c.id);
    if (stored.inspection) stored.inspection.stockMovementId = movement.id;
    return stored;
  });
}

export interface ResolutionInput {
  type: ResolutionType;
  amount: number;
  note: string;
}

/**
 * S-23.5 Resolution & credit note. A credit note is raised as PENDING and the case waits for
 * approval (BR-07); a plain reply with nothing written off is resolved straight away.
 */
export async function proposeResolution(id: string, input: ResolutionInput, by: Actor): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/resolution`, input);
  await mockDelay();
  if (input.note.trim().length < 5) fail('TEXT_REQUIRED');
  return updateLedger((ledger) => {
    const c = findCase(ledger, id);
    requireStatus(c, 'OPEN');
    let creditNoteId: string | undefined;
    if (input.type === 'CREDIT_NOTE') {
      const invoice = ledger.invoices.find((i) => i.id === c.invoiceId) ?? fail('INVOICE_REQUIRED');
      if (!(input.amount > 0)) fail('AMOUNT_REQUIRED');
      if (input.amount > creditableAmount(invoice, ledger.creditNotes)) fail('AMOUNT_TOO_HIGH');
      const note: LedgerCreditNote = {
        id: `cn-${Date.now().toString(36)}`,
        number: nextNumber(
          ledger.creditNotes.map((n) => n.number),
          'CN',
          3,
        ),
        customerCode: c.customerCode,
        invoiceId: invoice.id,
        caseId: c.id,
        amount: input.amount,
        reason: `${c.ref}: ${input.note.trim()}`,
        status: 'PENDING',
        requestedBy: by.name,
        createdAt: new Date().toISOString(),
      };
      ledger.creditNotes.unshift(note);
      creditNoteId = note.id;
    }
    const needsApproval = resolutionNeedsApproval(input.type, c.inspection?.condition);
    c.resolution = {
      type: input.type,
      amount: input.type === 'CREDIT_NOTE' ? input.amount : 0,
      creditNoteId,
      note: input.note.trim(),
      requestedBy: by.name,
      status: needsApproval ? 'PENDING' : 'APPROVED',
      decidedBy: needsApproval ? undefined : by.name,
    };
    c.status = needsApproval ? 'AWAITING_APPROVAL' : 'RESOLVED';
    return c;
  });
}

/** S-23.6 Approve credit note / write-off / re-grade. Four-eyes: not the person who proposed it (BR-07). */
export async function decideResolution(
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  note: string,
  by: Actor & { canApprove: boolean },
): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/resolution/decision`, { decision, note });
  await mockDelay();
  if (decision === 'REJECTED' && !checkAdjustmentReason(note).ok) fail('REASON_REQUIRED');
  const decided = updateLedger((ledger) => {
    const c = findCase(ledger, id);
    requireStatus(c, 'AWAITING_APPROVAL');
    if (!c.resolution) fail('WRONG_STATUS', 409);
    const resolution = c.resolution!;
    const allowed = checkCanApprove({
      action: resolution.type === 'CREDIT_NOTE' ? 'CREDIT_NOTE' : 'WRITE_OFF',
      requestedBy: resolution.requestedBy,
      approverId: by.name,
      approverCanApprove: by.canApprove,
    });
    if (!allowed.ok) fail(allowed.code as ReturnsErrorCode, 403);
    resolution.status = decision;
    resolution.decidedBy = by.name;
    const creditNote = ledger.creditNotes.find((n) => n.id === resolution.creditNoteId);
    if (creditNote) {
      creditNote.status = decision;
      creditNote.decidedBy = by.name;
      creditNote.decisionNote = note.trim() || undefined;
    }
    c.status = decision === 'APPROVED' ? 'RESOLVED' : 'OPEN';
    if (note.trim()) {
      c.messages.push({ at: new Date().toISOString(), by: by.name, text: note.trim(), external: false });
    }
    return c;
  });
  // A re-grade goes back into stock as grade C only once it is approved.
  return decision === 'APPROVED' && decided.inspection?.condition === 'REGRADE'
    ? restock(decided, 'C', by.name)
    : decided;
}

/** S-23.7 Reply to customer (external, shown in the portal) or add an internal note. */
export async function addMessage(id: string, text: string, external: boolean, by: Actor): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/messages`, { text, external });
  await mockDelay();
  if (!text.trim()) fail('TEXT_REQUIRED');
  return updateLedger((ledger) => {
    const c = findCase(ledger, id);
    c.messages.push({ at: new Date().toISOString(), by: by.name, text: text.trim(), external });
    return c;
  });
}

/** The claim isn't valid: the case is kept, marked rejected, with the reason (BR-09: never deleted). */
export async function rejectClaim(id: string, reason: string, by: Actor): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/reject`, { reason });
  await mockDelay();
  if (!checkAdjustmentReason(reason).ok) fail('REASON_REQUIRED');
  return updateLedger((ledger) => {
    const c = findCase(ledger, id);
    requireStatus(c, 'OPEN', 'INSPECTION');
    c.status = 'REJECTED';
    c.messages.push({ at: new Date().toISOString(), by: by.name, text: reason.trim(), external: true });
    return c;
  });
}

export async function closeCase(id: string): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>(`${ENDPOINT}/${id}/close`);
  await mockDelay();
  return updateLedger((ledger) => {
    const c = findCase(ledger, id);
    requireStatus(c, 'RESOLVED', 'REJECTED');
    c.status = 'CLOSED';
    return c;
  });
}

const CODES: ReturnsErrorCode[] = [
  'REASON_REQUIRED',
  'TEXT_REQUIRED',
  'NO_ITEMS',
  'BAD_QUANTITY',
  'ACCEPTED_TOO_HIGH',
  'AMOUNT_TOO_HIGH',
  'AMOUNT_REQUIRED',
  'INVOICE_REQUIRED',
  'WRONG_INVOICE',
  'UNKNOWN_CUSTOMER',
  'WRONG_STATUS',
  'SELF_APPROVAL',
  'NOT_AN_APPROVER',
  'NOT_FOUND',
];

/** i18n key for an error from this API. */
export function returnsErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : err instanceof ApiError ? err.code : undefined;
  return CODES.includes(code as ReturnsErrorCode) ? `returns.errors.${code}` : 'common.saveError';
}
