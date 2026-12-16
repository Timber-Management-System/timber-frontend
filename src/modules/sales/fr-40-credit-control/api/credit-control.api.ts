/**
 * FR-40 credit control API (BR-08 credit limit, BR-07 approval, BR-09 logged changes).
 * Components call these functions, never fetch.
 *
 * Mock mode works on the shared customer ledger (src/shared/lib/mock/sales-ledger.mock.ts), so
 * balances match invoices & payments (FR-39). Holds, limit changes and reminders are also written
 * to a credit activity log kept by this module.
 *
 * Backend (timber-backend, lk.timbertrack.sales.fr40_credit_control):
 *   GET  /sales/credit-control                               ledger + credit activity log
 *   POST /sales/credit-control/overrides                     request an over-limit override
 *   POST /sales/credit-control/overrides/{id}/decision       approve / reject (not the requester)
 *   POST /sales/credit-control/customers/{code}/hold         set or release a credit hold
 *   PUT  /sales/credit-control/customers/{code}/limit        change the credit limit
 *   POST /sales/credit-control/customers/{code}/reminders    e-mail a payment reminder
 */
import { checkCanApprove } from '@/business-rules/br-07-approvals';
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';
import { readLedger, updateLedger } from '@/shared/lib/mock/sales-ledger.mock';
import type { CreditOverrideRequest, SalesLedger } from '@/shared/types/sales-ledger';

import type { CreditEvent, CreditEventType } from '../types/credit-control.types';
import { orderCreditCheck } from '../utils/credit';

const ENDPOINT = '/sales/credit-control';
const EVENTS_KEY = 'fr40-credit-events-v1';

export type CreditErrorCode =
  | 'REASON_REQUIRED'
  | 'SELF_APPROVAL'
  | 'NOT_AN_APPROVER'
  | 'NOT_PENDING'
  | 'NOT_NEEDED'
  | 'NO_CHANGE'
  | 'CUSTOMER_ON_HOLD'
  | 'ALREADY_REQUESTED'
  | 'ORDER_NOT_ELIGIBLE'
  | 'INVALID_LIMIT'
  | 'NO_EMAIL'
  | 'NOT_FOUND';

export interface CreditControlData {
  ledger: SalesLedger;
  events: CreditEvent[];
}

/** The person acting, as the backend will read it from the session. */
export interface Actor {
  id: string;
  name: string;
}

function seedEvents(): CreditEvent[] {
  const today = companyToday();
  const at = (days: number, time = '09:30') => `${addDays(today, days)}T${time}:00+05:30`;
  return [
    {
      id: 'ce-003',
      customerCode: 'CUS-005',
      type: 'HOLD',
      at: at(-12),
      by: 'Tharindu Gunawardena',
      note: 'Invoice over 60 days overdue',
    },
    {
      id: 'ce-002',
      customerCode: 'CUS-003',
      type: 'REMINDER',
      at: at(-6, '11:05'),
      by: 'Tharindu Gunawardena',
      note: 'Payment reminder for INV-2026-0248 sent to purchasing@northstar.lk',
    },
    {
      id: 'ce-001',
      customerCode: 'CUS-002',
      type: 'LIMIT',
      at: at(-40),
      by: 'Tharindu Gunawardena',
      note: 'Annual review – larger orders expected for Q4',
      from: 4_000_000,
      to: 5_000_000,
    },
  ];
}

const readEvents = () => readMock(EVENTS_KEY, seedEvents);

function logEvent(event: Omit<CreditEvent, 'id' | 'at'>) {
  const events = readEvents();
  const id = `ce-${String(events.length + 1).padStart(3, '0')}-${Date.now().toString(36)}`;
  events.unshift({ ...event, id, at: new Date().toISOString() });
  writeMock(EVENTS_KEY, events);
}

const requireReason = (reason: string) => {
  if (!checkAdjustmentReason(reason).ok) throw new MockApiError('REASON_REQUIRED', 422);
};

export async function loadCreditControl(): Promise<CreditControlData> {
  if (!USE_MOCK_API) return api.get<CreditControlData>(ENDPOINT);
  await mockDelay();
  return { ledger: readLedger(), events: readEvents() };
}

export interface OverrideRequestInput {
  customerCode: string;
  orderRef: string;
  reason: string;
}

/** S-18.17: ask for approval to go over the credit limit for one order (BR-08 → BR-07). */
export async function requestOverride(input: OverrideRequestInput, by: Actor): Promise<CreditOverrideRequest> {
  if (!USE_MOCK_API) return api.post<CreditOverrideRequest>(`${ENDPOINT}/overrides`, input);
  await mockDelay();
  requireReason(input.reason);
  return updateLedger((ledger) => {
    const order = ledger.orders.find((o) => o.ref === input.orderRef && o.customerCode === input.customerCode);
    if (!order) throw new MockApiError('NOT_FOUND', 404);
    if (ledger.overrides.some((r) => r.orderRef === order.ref && r.status !== 'REJECTED')) {
      throw new MockApiError('ALREADY_REQUESTED', 409);
    }
    const check = orderCreditCheck(ledger, order, companyToday());
    if (check.ok) throw new MockApiError('NOT_NEEDED', 409);
    if (check.code === 'CUSTOMER_ON_HOLD') throw new MockApiError('CUSTOMER_ON_HOLD', 409);
    const request: CreditOverrideRequest = {
      id: `co-${Date.now().toString(36)}`,
      customerCode: order.customerCode,
      orderRef: order.ref,
      amount: order.amount,
      reason: input.reason.trim(),
      status: 'PENDING',
      requestedBy: by.name,
      requestedAt: new Date().toISOString(),
    };
    ledger.overrides.unshift(request);
    return request;
  });
}

/** Approve or reject an override. Four-eyes: the requester can't decide it (BR-07). */
export async function decideOverride(
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  note: string,
  by: Actor & { canApprove: boolean },
): Promise<CreditOverrideRequest> {
  if (!USE_MOCK_API) return api.post<CreditOverrideRequest>(`${ENDPOINT}/overrides/${id}/decision`, { decision, note });
  await mockDelay();
  if (decision === 'REJECTED') requireReason(note);
  return updateLedger((ledger) => {
    const request = ledger.overrides.find((r) => r.id === id);
    if (!request) throw new MockApiError('NOT_FOUND', 404);
    if (request.status !== 'PENDING') throw new MockApiError('NOT_PENDING', 409);
    const allowed = checkCanApprove({
      action: 'CREDIT_OVERRIDE',
      requestedBy: request.requestedBy,
      approverId: by.name,
      approverCanApprove: by.canApprove,
    });
    if (!allowed.ok) throw new MockApiError(allowed.code, 403);
    request.status = decision;
    request.decidedBy = by.name;
    request.decisionNote = note.trim() || undefined;
    return request;
  });
}

/** Put a customer on credit hold (new orders and dispatches blocked, BR-08) or release them. */
export async function setCreditHold(customerCode: string, onHold: boolean, reason: string, by: Actor): Promise<void> {
  if (!USE_MOCK_API) return api.post(`${ENDPOINT}/customers/${customerCode}/hold`, { onHold, reason });
  await mockDelay();
  requireReason(reason);
  updateLedger((ledger) => {
    const customer = ledger.customers.find((c) => c.code === customerCode);
    if (!customer) throw new MockApiError('NOT_FOUND', 404);
    if (customer.onHold === onHold) throw new MockApiError('NO_CHANGE', 409);
    customer.onHold = onHold;
    customer.holdReason = onHold ? reason.trim() : undefined;
  });
  logEvent({ customerCode, type: onHold ? 'HOLD' : 'RELEASE', by: by.name, note: reason.trim() });
}

/** Change the credit limit. Never deleted or overwritten silently: old and new value are logged (BR-09). */
export async function changeCreditLimit(
  customerCode: string,
  creditLimit: number,
  reason: string,
  by: Actor,
): Promise<void> {
  if (!USE_MOCK_API) return api.put(`${ENDPOINT}/customers/${customerCode}/limit`, { creditLimit, reason });
  await mockDelay();
  if (!Number.isFinite(creditLimit) || creditLimit < 0) throw new MockApiError('INVALID_LIMIT', 422);
  requireReason(reason);
  const from = updateLedger((ledger) => {
    const customer = ledger.customers.find((c) => c.code === customerCode);
    if (!customer) throw new MockApiError('NOT_FOUND', 404);
    if (customer.creditLimit === creditLimit) throw new MockApiError('NO_CHANGE', 409);
    const old = customer.creditLimit;
    customer.creditLimit = creditLimit;
    return old;
  });
  logEvent({ customerCode, type: 'LIMIT', by: by.name, note: reason.trim(), from, to: creditLimit });
}

/** E-mail a payment reminder listing the customer's open invoices. */
export async function sendReminder(customerCode: string, note: string, by: Actor): Promise<void> {
  if (!USE_MOCK_API) return api.post(`${ENDPOINT}/customers/${customerCode}/reminders`, { note });
  await mockDelay();
  const customer = readLedger().customers.find((c) => c.code === customerCode);
  if (!customer) throw new MockApiError('NOT_FOUND', 404);
  if (!customer.contactEmail) throw new MockApiError('NO_EMAIL', 422);
  logEvent({ customerCode, type: 'REMINDER', by: by.name, note: note.trim() || customer.contactEmail });
}

const CODES: CreditErrorCode[] = [
  'REASON_REQUIRED',
  'SELF_APPROVAL',
  'NOT_AN_APPROVER',
  'NOT_PENDING',
  'NOT_NEEDED',
  'NO_CHANGE',
  'CUSTOMER_ON_HOLD',
  'ALREADY_REQUESTED',
  'ORDER_NOT_ELIGIBLE',
  'INVALID_LIMIT',
  'NO_EMAIL',
  'NOT_FOUND',
];

/** i18n key for an error from this API. */
export function creditErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : err instanceof ApiError ? err.code : undefined;
  return CODES.includes(code as CreditErrorCode) ? `creditControl.errors.${code}` : 'common.saveError';
}

export type { CreditEventType };
