import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { ExpiringDocument, ExpiryAlert } from '../types/expiry.types';
import { acknowledgeAlert, generateAlerts, type ExpiryServerState } from '../utils/alert-server';

/**
 * PROPOSED endpoints: no backend contract is published yet (docs/api/README.md).
 * Change them here, in this one place, when the backend team publishes theirs.
 * See docs/api/fr-06-fr-07-proposed-contract.md.
 */
const ENDPOINT = {
  documents: '/licence-permit/expiry/documents',
  alerts: '/licence-permit/expiry/alerts',
  acknowledge: (id: string) => `/licence-permit/expiry/alerts/${encodeURIComponent(id)}/acknowledge`,
};

// ---------------------------------------------------------------------------------------------
// Mock data (only while NEXT_PUBLIC_USE_MOCK_API=true). Dates are relative to the day the mock
// data is first created, so every threshold is represented. Alerts are produced by the server
// emulation in utils/alert-server.ts, the way the real scheduled job will produce them.
// ---------------------------------------------------------------------------------------------
const MOCK_KEY = 'fr07-expiry-v1';

function seed(): ExpiryServerState {
  const today = companyToday();
  const doc = (
    id: string,
    reference: string,
    kind: ExpiringDocument['kind'],
    holder: string,
    expiresInDays: number,
  ): ExpiringDocument => ({
    id,
    reference,
    kind,
    holder,
    issuedOn: addDays(today, expiresInDays - 365),
    expiresOn: addDays(today, expiresInDays),
    status: 'ACTIVE',
  });
  return {
    documents: [
      doc('d1', 'TP-2026-014', 'TRANSPORT_PERMIT', 'Ceylon Timber Haulage (Pvt) Ltd', -2),
      doc('d2', 'FP-2026-002', 'FELLING_PERMIT', 'Kalutara Ridge Block 2', 3),
      doc('d3', 'TP-2026-021', 'TRANSPORT_PERMIT', 'Rajarata Log Transport', 7),
      doc('d4', 'CL-2024-007', 'COMPANY_LICENCE', 'Timber Corporation Sawmill Licence', 12),
      doc('d5', 'FP-2026-003', 'FELLING_PERMIT', 'Kegalle Block B', 14),
      doc('d6', 'TP-2026-030', 'TRANSPORT_PERMIT', 'Southern Fleet 12', 21),
      doc('d7', 'FP-2026-001', 'FELLING_PERMIT', 'Ratnapura South Lot A', 30),
      doc('d8', 'FP-2026-004', 'FELLING_PERMIT', 'Matara Lowland Reserve', 120),
      doc('d9', 'CL-2025-002', 'COMPANY_LICENCE', 'Timber Transport Licence', 240),
    ],
    alerts: [],
  };
}

function load(): ExpiryServerState {
  const state = readMock<ExpiryServerState>(MOCK_KEY, seed);
  const next = generateAlerts(state, new Date(), companyToday()); // stands in for the daily server job
  if (next !== state) writeMock(MOCK_KEY, next);
  return next;
}

// ---------------------------------------------------------------------------------------------

export async function listExpiringDocuments(): Promise<ExpiringDocument[]> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load().documents;
  }
  return api.get<ExpiringDocument[]>(ENDPOINT.documents);
}

/** Every alert ever generated, newest first: the UI derives "open" alerts and "history" from it. */
export async function listExpiryAlerts(): Promise<ExpiryAlert[]> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load().alerts;
  }
  return api.get<ExpiryAlert[]>(ENDPOINT.alerts);
}

/** Saves the acknowledgement on the server and returns the stored alert. Throws on failure. */
export async function acknowledgeExpiryAlert(id: string, userName: string): Promise<ExpiryAlert> {
  if (USE_MOCK_API) {
    await mockDelay(300);
    const outcome = acknowledgeAlert(load(), id, userName, new Date());
    if (!outcome.ok) throw new MockApiError('ALERT_NOT_FOUND', 404);
    writeMock(MOCK_KEY, outcome.state);
    return outcome.alert;
  }
  return api.post<ExpiryAlert>(ENDPOINT.acknowledge(id));
}
