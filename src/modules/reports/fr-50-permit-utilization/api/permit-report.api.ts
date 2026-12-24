/**
 * FR-50 permit utilisation & expiry report. Read-only: it reuses the data owned by FR-06 (quota
 * tracking) and FR-07 (expiry alerts) through their API functions, so both screens always agree.
 *
 * With a backend, GET /reports/permit-utilization returns the same records in one call.
 */
import { listFellingEntries, listQuotaPermits } from '@/modules/licence-permit/fr-06-quota-tracking/api/quota.api';
import type { FellingEntry, QuotaPermit } from '@/modules/licence-permit/fr-06-quota-tracking/types/quota.types';
import { listExpiringDocuments } from '@/modules/licence-permit/fr-07-expiry-alerts/api/expiry.api';
import type { ExpiringDocument } from '@/modules/licence-permit/fr-07-expiry-alerts/types/expiry.types';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';

export interface PermitReportData {
  permits: QuotaPermit[];
  entries: FellingEntry[];
  documents: ExpiringDocument[];
}

export async function loadPermitReport(): Promise<PermitReportData> {
  if (!USE_MOCK_API) return api.get<PermitReportData>('/reports/permit-utilization');
  const [permits, documents] = await Promise.all([listQuotaPermits(), listExpiringDocuments()]);
  const entries = (await Promise.all(permits.map((p) => listFellingEntries(p.id)))).flat();
  return { permits, entries, documents };
}
