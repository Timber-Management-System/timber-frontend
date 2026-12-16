/**
 * FR-50 permit utilisation & expiry report. Read-only.
 *
 * Backend (REPORTS read):
 *   GET /reports/permit-utilization -> { asOf, permits, entries, documents, rows }
 *     permits, entries and documents are the same records FR-06 (quota tracking) and FR-07
 *     (expiry alerts) serve, so the screens always agree. rows is the server's forecast per
 *     permit (the same rules as utils/utilization.ts), used for the CSV and PDF.
 *   GET /reports/permit-utilization?format=csv|pdf -> the file (permit utilisation, and the
 *     licences and permits expiring within 90 days). Any other format is 400 VALIDATION_FAILED.
 *
 * The mock combines the FR-06 and FR-07 module APIs, and downloads a CSV for both formats.
 */
import { listFellingEntries, listQuotaPermits } from '@/modules/licence-permit/fr-06-quota-tracking/api/quota.api';
import type { FellingEntry, QuotaPermit } from '@/modules/licence-permit/fr-06-quota-tracking/types/quota.types';
import { listExpiringDocuments } from '@/modules/licence-permit/fr-07-expiry-alerts/api/expiry.api';
import type { ExpiringDocument } from '@/modules/licence-permit/fr-07-expiry-alerts/types/expiry.types';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';

import { utilisationRows } from '../utils/utilization';

const ENDPOINT = '/reports/permit-utilization';

export interface PermitReportData {
  permits: QuotaPermit[];
  entries: FellingEntry[];
  documents: ExpiringDocument[];
}

export type PermitReportFormat = 'csv' | 'pdf';

export interface PermitReportFile {
  blob: Blob;
  fileName: string;
}

export async function loadPermitReport(): Promise<PermitReportData> {
  if (!USE_MOCK_API) {
    const { permits, entries, documents } = await api.get<PermitReportData>(ENDPOINT);
    return { permits, entries, documents };
  }
  const [permits, documents] = await Promise.all([listQuotaPermits(), listExpiringDocuments()]);
  const entries = (await Promise.all(permits.map((p) => listFellingEntries(p.id)))).flat();
  return { permits, entries, documents };
}

export async function downloadPermitReport(format: PermitReportFormat): Promise<PermitReportFile> {
  const today = companyToday();
  if (!USE_MOCK_API) {
    const blob = await api.download(ENDPOINT, { format });
    return { blob, fileName: `permit-utilisation-${today}.${format}` };
  }
  const { permits, entries } = await loadPermitReport();
  const cell = (v: string | number | undefined) => {
    const s = v === undefined ? '' : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = [
    'Permit',
    'Site',
    'Allocated m³',
    'Used m³',
    'Used %',
    'Remaining m³',
    'Days left',
    'Runs out on',
    'Outlook',
  ];
  const lines = utilisationRows(permits, entries, today).map((r) =>
    [
      r.permit.reference,
      r.permit.siteName,
      r.permit.allocatedM3,
      r.permit.usedM3,
      r.usedPct,
      r.remainingM3,
      r.daysLeft,
      r.runsOutOn,
      r.outlook,
    ]
      .map(cell)
      .join(','),
  );
  const csv = '﻿' + [head.join(','), ...lines].join('\r\n') + '\r\n';
  return { blob: new Blob([csv], { type: 'text/csv' }), fileName: `permit-utilisation-${today}.csv` };
}
