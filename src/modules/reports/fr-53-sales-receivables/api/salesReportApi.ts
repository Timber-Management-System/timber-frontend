/**
 * FR-53 sales & receivables report API. Components call these functions, never fetch.
 *
 * Mock mode reads the shared customer ledger (src/shared/lib/mock/sales-ledger.mock.ts), the same
 * data as invoicing (FR-39), credit control (FR-40) and the customer portal (FR-42), so a balance
 * on this report is the balance everywhere else.
 *
 * PROPOSED endpoint (not in docs/api/ yet; confirm with the backend):
 *   GET /reports/sales-receivables → { customers, invoices, payments, creditNotes, orders }
 * The report works out the totals itself (utils/report.ts), so the backend only has to return the ledger.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay } from '@/shared/lib/mock-store';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import type { SalesLedger } from '@/shared/types/sales-ledger';

const ENDPOINT = '/reports/sales-receivables'; // PROPOSED

export type SalesReportData = Pick<SalesLedger, 'customers' | 'invoices' | 'payments' | 'creditNotes' | 'orders'>;

export async function loadSalesReport(): Promise<SalesLedger> {
  if (!USE_MOCK_API) {
    const data = await api.get<SalesReportData>(ENDPOINT);
    return { ...data, overrides: [], cases: [] };
  }
  await mockDelay();
  return readLedger();
}
