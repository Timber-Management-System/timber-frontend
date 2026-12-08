/**
 * FR-49 profitability API. Components call these functions, never fetch.
 *
 * The backend should return one profit line per invoice line: revenue before VAT less credit
 * notes, and cost from the approved cost per m³ (FR-46) of the source site (FR-33 traceability).
 *
 * TODO: the endpoint is not in docs/api/ yet; the path is a placeholder to confirm with the backend.
 * TODO: margin target and floor come from master data (S-28.7) once FR-57 exposes them.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import { mockDelay } from '@/shared/lib/mock-store';

import { profitLines, type CostRate, type MarginSettings, type ProfitLine } from '../utils/profitability';

const ENDPOINT = '/finance/profitability'; // TODO: confirm with docs/api/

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
