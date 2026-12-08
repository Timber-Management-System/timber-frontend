/**
 * FR-50 permit utilisation & expiry report. Read-only: it reuses the data owned by FR-06 (quota
 * tracking) and FR-07 (expiry alerts) through their API functions, so both screens always agree.
 *
 * TODO: when the backend publishes a report endpoint (e.g. GET /reports/permit-utilization),
 * call it here instead of combining the two module APIs.
 */
import { listFellingEntries, listQuotaPermits } from '@/modules/licence-permit/fr-06-quota-tracking/api/quota.api';
import type { FellingEntry, QuotaPermit } from '@/modules/licence-permit/fr-06-quota-tracking/types/quota.types';
import { listExpiringDocuments } from '@/modules/licence-permit/fr-07-expiry-alerts/api/expiry.api';
import type { ExpiringDocument } from '@/modules/licence-permit/fr-07-expiry-alerts/types/expiry.types';

export interface PermitReportData {
  permits: QuotaPermit[];
  entries: FellingEntry[];
  documents: ExpiringDocument[];
}

export async function loadPermitReport(): Promise<PermitReportData> {
  const [permits, documents] = await Promise.all([listQuotaPermits(), listExpiringDocuments()]);
  const entries = (await Promise.all(permits.map((p) => listFellingEntries(p.id)))).flat();
  return { permits, entries, documents };
}
