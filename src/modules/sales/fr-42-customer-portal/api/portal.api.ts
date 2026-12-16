/**
 * FR-42 customer portal API (WR-09). Components call these functions, never fetch.
 *
 * Customer side: everything is scoped to the signed-in customer. The real backend reads the
 * customer from the session; the mock finds them by the session email (the contact email on the
 * customer record) and returns `scopeLedger(...)` so nothing about other customers or internal notes
 * ever reaches the browser.
 *
 * Staff side (S-24.9): invite a customer, resend, suspend / reactivate their portal access.
 *
 * Backend (timber-backend, lk.timbertrack.sales.fr42_customer_portal):
 *   GET  /portal/account                              the signed-in customer's scoped account
 *   POST /portal/cases                                raise a complaint or return (channel PORTAL)
 *   POST /portal/cases/{id}/messages                  customer reply on their own case
 *   GET  /sales/portal-access                         customers with their portal access
 *   POST /sales/portal-access/{code}/invite           send or resend the invite (24-hour code by e-mail)
 *   POST /sales/portal-access/{code}/suspend          stop access, with a reason
 *   POST /sales/portal-access/{code}/reactivate       restore access, with a reason
 */
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError } from '@/shared/lib/mock-store';
import { nextNumber, readLedger, updateLedger } from '@/shared/lib/mock/sales-ledger.mock';
import type { CaseCategory, CaseType, LedgerCase, LedgerCustomer } from '@/shared/types/sales-ledger';

import { findCustomerByEmail, scopeLedger, type PortalAccount } from '../utils/portal';

export type PortalErrorCode =
  | 'NOT_LINKED'
  | 'SUSPENDED'
  | 'TEXT_REQUIRED'
  | 'REASON_REQUIRED'
  | 'NO_EMAIL'
  | 'EMAIL_IN_USE'
  | 'INVOICE_REQUIRED'
  | 'WRONG_INVOICE'
  | 'WRONG_STATUS'
  | 'NOT_FOUND';

const fail = (code: PortalErrorCode, status = 422): never => {
  throw new MockApiError(code, status);
};

/** The signed-in customer's record, or an error the portal can explain. */
function customerFor(email: string): LedgerCustomer {
  const customer = findCustomerByEmail(readLedger(), email) ?? fail('NOT_LINKED', 403);
  if (customer.portalAccess === 'SUSPENDED') fail('SUSPENDED', 403);
  return customer;
}

export async function loadPortalAccount(email: string): Promise<PortalAccount> {
  if (!USE_MOCK_API) return api.get<PortalAccount>('/portal/account');
  await mockDelay();
  const customer = customerFor(email);
  // First visit after the invite: the account becomes active.
  if (customer.portalAccess === 'INVITED' || customer.portalAccess === 'NONE') {
    updateLedger((ledger) => {
      const c = ledger.customers.find((x) => x.code === customer.code);
      if (c) c.portalAccess = 'ACTIVE';
    });
  }
  return scopeLedger(readLedger(), customer.code) ?? fail('NOT_LINKED', 403);
}

export interface PortalCaseInput {
  type: CaseType;
  invoiceId?: string;
  category: CaseCategory;
  description: string;
}

/** S-24.7 Raise a complaint or return. It reaches the sales team's register (FR-41) as a portal case. */
export async function raisePortalCase(email: string, input: PortalCaseInput): Promise<LedgerCase> {
  if (!USE_MOCK_API) return api.post<LedgerCase>('/portal/cases', input);
  await mockDelay();
  if (input.description.trim().length < 10) fail('TEXT_REQUIRED');
  const customer = customerFor(email);
  if (input.type === 'RETURN' && !input.invoiceId) fail('INVOICE_REQUIRED');
  return updateLedger((ledger) => {
    const invoice = ledger.invoices.find((i) => i.id === input.invoiceId && i.customerCode === customer.code);
    if (input.invoiceId && invoice?.status !== 'ISSUED') fail('WRONG_INVOICE');
    const ref = nextNumber(
      ledger.cases.map((c) => c.ref),
      'RC',
      3,
    );
    const now = new Date().toISOString();
    const created: LedgerCase = {
      id: `case-${ref.split('-').pop()}`,
      ref,
      type: input.type,
      customerCode: customer.code,
      invoiceId: invoice?.id,
      orderRef: invoice?.orderRef,
      raisedAt: now,
      dueBy: addDays(companyToday(), 7),
      channel: 'PORTAL',
      category: input.category,
      description: input.description.trim(),
      items: [],
      // Returns are checked at the yard first; the sales team adds the exact items.
      status: input.type === 'RETURN' ? 'INSPECTION' : 'OPEN',
      messages: [{ at: now, by: customer.contactName, text: input.description.trim(), external: true }],
    };
    ledger.cases.unshift(created);
    return scopeLedger(ledger, customer.code)!.cases[0];
  });
}

/** The customer replies on one of their own cases. */
export async function replyToPortalCase(email: string, caseId: string, text: string): Promise<void> {
  if (!USE_MOCK_API) return api.post(`/portal/cases/${caseId}/messages`, { text });
  await mockDelay();
  if (!text.trim()) fail('TEXT_REQUIRED');
  const customer = customerFor(email);
  updateLedger((ledger) => {
    const c = ledger.cases.find((x) => x.id === caseId && x.customerCode === customer.code) ?? fail('NOT_FOUND', 404);
    if (c.status === 'CLOSED') fail('WRONG_STATUS', 409);
    c.messages.push({ at: new Date().toISOString(), by: customer.contactName, text: text.trim(), external: true });
  });
}

// ------------------------------------------------------------------------------------------------
// Staff: portal access (S-24.9)
// ------------------------------------------------------------------------------------------------

export type PortalAccessRow = Pick<
  LedgerCustomer,
  'code' | 'name' | 'type' | 'contactName' | 'contactEmail' | 'portalAccess' | 'portalInvitedAt' | 'onHold'
>;

export async function loadPortalAccess(): Promise<PortalAccessRow[]> {
  if (!USE_MOCK_API) return api.get<PortalAccessRow[]>('/sales/portal-access');
  await mockDelay();
  return readLedger().customers.map((c) => ({
    code: c.code,
    name: c.name,
    type: c.type,
    contactName: c.contactName,
    contactEmail: c.contactEmail,
    portalAccess: c.portalAccess,
    portalInvitedAt: c.portalInvitedAt,
    onHold: c.onHold,
  }));
}

/** Send (or resend) the invite: a 24-hour code to set the password goes to the customer's contact email. */
export async function invitePortalUser(customerCode: string): Promise<PortalAccessRow> {
  if (!USE_MOCK_API) return api.post<PortalAccessRow>(`/sales/portal-access/${customerCode}/invite`);
  await mockDelay();
  return updateLedger((ledger) => {
    const c = ledger.customers.find((x) => x.code === customerCode) ?? fail('NOT_FOUND', 404);
    if (!c.contactEmail) fail('NO_EMAIL');
    if (c.portalAccess === 'SUSPENDED') fail('WRONG_STATUS', 409);
    if (c.portalAccess !== 'ACTIVE') c.portalAccess = 'INVITED';
    c.portalInvitedAt = new Date().toISOString();
    return { ...c };
  });
}

/** Stop or restore a customer's portal sign-in. The reason is kept (BR-09). */
export async function setPortalSuspended(customerCode: string, suspended: boolean, reason: string): Promise<void> {
  if (!USE_MOCK_API)
    return api.post(`/sales/portal-access/${customerCode}/${suspended ? 'suspend' : 'reactivate'}`, { reason });
  await mockDelay();
  if (!checkAdjustmentReason(reason).ok) fail('REASON_REQUIRED');
  updateLedger((ledger) => {
    const c = ledger.customers.find((x) => x.code === customerCode) ?? fail('NOT_FOUND', 404);
    c.portalAccess = suspended ? 'SUSPENDED' : c.portalInvitedAt ? 'ACTIVE' : 'NONE';
  });
}

const CODES: PortalErrorCode[] = [
  'NOT_LINKED',
  'SUSPENDED',
  'TEXT_REQUIRED',
  'REASON_REQUIRED',
  'NO_EMAIL',
  'EMAIL_IN_USE',
  'INVOICE_REQUIRED',
  'WRONG_INVOICE',
  'WRONG_STATUS',
  'NOT_FOUND',
];

/** i18n key for an error from this API. */
export function portalErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : err instanceof ApiError ? err.code : undefined;
  return CODES.includes(code as PortalErrorCode) ? `portal.errors.${code}` : 'common.saveError';
}
