import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { getCompanyLicences } from '../../fr-04-company-licence/api/companyLicenceApi';
import { listFellingPermits } from '../../fr-05-felling-permit/api/felling-permit.api';
import { listTransportPermits } from '../../fr-08-transport-permit/api/transport-permit.api';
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
// Mock data (only while NEXT_PUBLIC_USE_MOCK_API=true). The documents are NOT a separate list:
// they are read from the modules that own them (FR-04 licences, FR-05 felling permits, FR-08
// transport permits), so every page shows the same expiry date for the same document. Only the
// alerts are stored here. They are produced by the server emulation in utils/alert-server.ts,
// the way the real scheduled job will produce them.
// ---------------------------------------------------------------------------------------------
const MOCK_KEY = 'fr07-alerts-v2';

const FELLING_ACTIVE = new Set(['ACTIVE']);
const TRANSPORT_ACTIVE = new Set(['ACTIVE', 'IN_TRANSIT']);

async function sourceDocuments(): Promise<ExpiringDocument[]> {
  const [licences, felling, transport] = await Promise.all([
    getCompanyLicences(),
    listFellingPermits(),
    listTransportPermits(),
  ]);
  return [
    ...licences.map<ExpiringDocument>((l) => ({
      id: `lic-${l.id}`,
      sourceId: l.id,
      reference: l.licenceNumber,
      kind: 'COMPANY_LICENCE',
      holder: l.issuingAuthority,
      issuedOn: l.issueDate,
      expiresOn: l.expiryDate,
      status: 'ACTIVE',
    })),
    ...felling.map<ExpiringDocument>((p) => ({
      id: `fp-${p.id}`,
      sourceId: p.id,
      reference: p.permitNo,
      kind: 'FELLING_PERMIT',
      holder: p.site,
      issuedOn: p.validFrom,
      expiresOn: p.validUntil,
      // Expired permits stay ACTIVE here until someone closes them, so the one-time
      // "expired" alert is raised. Drafts, pending, suspended and rejected ones are not alerted on.
      status: FELLING_ACTIVE.has(p.status) || p.status === 'EXPIRED' ? 'ACTIVE' : 'INACTIVE',
    })),
    ...transport.map<ExpiringDocument>((p) => ({
      id: `tp-${p.id}`,
      sourceId: p.id,
      reference: p.permitId,
      kind: 'TRANSPORT_PERMIT',
      holder: p.vehicleAndRoute,
      issuedOn: p.issuedDate,
      expiresOn: p.expiryDate,
      status: TRANSPORT_ACTIVE.has(p.status) || p.status === 'EXPIRED' ? 'ACTIVE' : 'INACTIVE',
    })),
  ];
}

async function load(): Promise<ExpiryServerState> {
  const stored = readMock<{ alerts: ExpiryAlert[] }>(MOCK_KEY, () => ({ alerts: [] }));
  const state: ExpiryServerState = { documents: await sourceDocuments(), alerts: stored.alerts };
  const next = generateAlerts(state, new Date(), companyToday()); // stands in for the daily server job
  if (next !== state) writeMock(MOCK_KEY, { alerts: next.alerts });
  return next;
}

// ---------------------------------------------------------------------------------------------

/** Documents and alerts in one call, so both always come from the same moment. */
export async function loadExpiryOverview(): Promise<ExpiryServerState> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load();
  }
  const [documents, alerts] = await Promise.all([
    api.get<ExpiringDocument[]>(ENDPOINT.documents),
    api.get<ExpiryAlert[]>(ENDPOINT.alerts),
  ]);
  return { documents, alerts };
}

export async function listExpiringDocuments(): Promise<ExpiringDocument[]> {
  return (await loadExpiryOverview()).documents;
}

/** Every alert ever generated, newest first: the UI derives "open" alerts and "history" from it. */
export async function listExpiryAlerts(): Promise<ExpiryAlert[]> {
  return (await loadExpiryOverview()).alerts;
}

/** Saves the acknowledgement on the server and returns the stored alert. Throws on failure. */
export async function acknowledgeExpiryAlert(id: string, userName: string): Promise<ExpiryAlert> {
  if (USE_MOCK_API) {
    await mockDelay(300);
    const outcome = acknowledgeAlert(await load(), id, userName, new Date());
    if (!outcome.ok) throw new MockApiError('ALERT_NOT_FOUND', 404);
    writeMock(MOCK_KEY, { alerts: outcome.state.alerts });
    return outcome.alert;
  }
  return api.post<ExpiryAlert>(ENDPOINT.acknowledge(id));
}
