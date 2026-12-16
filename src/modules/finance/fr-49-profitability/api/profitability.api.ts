/**
 * FR-49 profitability API. Components call these functions, never fetch.
 *
 * Backend (INVOICES_PAYMENTS create or approve, CUSTOMERS_SALES approve, or the auditor):
 *   GET /finance/profitability -> { lines, rates, settings }
 *     lines: one per line of an issued invoice in the last two years. revenue is before VAT, less
 *       its share of approved credit notes; cost is m³ x the approved cost per m³ (FR-46) in force
 *       on the invoice date; site is traced through dispatch, stock and felling (FR-33), or
 *       "Not traced".
 *     rates: the cost per m³ by part. site and species are "*" while rates are company-wide.
 *     settings: targetPct and floorPct from the latest finance margin setting (default 20 / 10).
 *   Margin settings are kept at /finance/profitability/margin-settings (list, get, POST, PUT).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import { mockDelay } from '@/shared/lib/mock-store';

import { profitLines, type CostRate, type MarginSettings, type ProfitLine } from '../utils/profitability';

const ENDPOINT = '/finance/profitability';

export interface ProfitabilityData {
  lines: ProfitLine[];
  rates: CostRate[];
  settings: MarginSettings;
}

/** Approved cost per m³ (LKR) by source site and species, as costed in FR-46. */
const RATES: CostRate[] = [
  {
    site: 'Kurunegala – Block A',
    species: 'Teak',
    parts: { TIMBER: 95_000, FELLING: 12_000, TRANSPORT: 9_000, SAWMILL: 28_000, OVERHEAD: 14_000 },
  },
  {
    site: 'Matale – Block C',
    species: 'Teak',
    parts: { TIMBER: 105_000, FELLING: 14_000, TRANSPORT: 13_000, SAWMILL: 28_000, OVERHEAD: 14_000 },
  },
  {
    site: 'Matale – Block C',
    species: 'Mahogany',
    parts: { TIMBER: 78_000, FELLING: 12_000, TRANSPORT: 13_000, SAWMILL: 24_000, OVERHEAD: 12_000 },
  },
  {
    site: 'Kandy – Block B',
    species: 'Jak',
    parts: { TIMBER: 72_000, FELLING: 11_000, TRANSPORT: 10_000, SAWMILL: 22_000, OVERHEAD: 10_000 },
  },
];

const SETTINGS: MarginSettings = { targetPct: 25, floorPct: 12 };

/** Mock traceability: which site a line's timber came from. */
function siteOf(invoice: { number: string }, lineIndex: number, species: string): string {
  if (species === 'Mahogany') return 'Matale – Block C';
  if (species === 'Jak') return 'Kandy – Block B';
  const n = Number(invoice.number.slice(-4)) + lineIndex;
  return n % 2 === 0 ? 'Kurunegala – Block A' : 'Matale – Block C';
}

export async function loadProfitability(): Promise<ProfitabilityData> {
  if (!USE_MOCK_API) return api.get<ProfitabilityData>(ENDPOINT);
  await mockDelay();
  const ledger = readLedger();
  const name = (code: string) => ledger.customers.find((c) => c.code === code)?.name ?? code;
  const lines = profitLines(ledger.invoices, ledger.creditNotes, name, RATES, (invoice, i) =>
    siteOf(invoice, i, invoice.lines[i].species),
  );
  return { lines, rates: RATES, settings: SETTINGS };
}
