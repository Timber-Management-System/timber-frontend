/**
 * FR-49 profitability API. Components call these functions, never fetch.
 *
 * The backend should return one profit line per invoice line: revenue before VAT less credit
 * notes, and cost from the approved cost per m³ (FR-46) of the source site (FR-33 traceability).
 *
 * The margin targets (S-28.7) are read with the lines and saved under {@link TARGETS}.
 */
import { listSpecies } from '@/modules/audit-admin/fr-57-master-data';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { profitLines, type CostRate, type MarginSettings, type ProfitLine } from '../utils/profitability';

const ENDPOINT = '/finance/profitability';
const TARGETS = '/finance/profitability/margin-targets';
const MOCK_TARGETS_KEY = 'profitability-margin-targets';

export interface ProfitabilityData {
  lines: ProfitLine[];
  rates: CostRate[];
  settings: MarginSettings;
}

export interface SpeciesTarget {
  speciesId: number;
  species: string;
  /** Empty when the species uses the company target. */
  targetPct?: number;
}

export interface MarginTargets {
  targetPct: number;
  /** Below this a row is red. */
  minimumPct: number;
  warnWithinPts?: number;
  speciesTargets: SpeciesTarget[];
  /** Date the targets in force started; missing while the built-in ones are used. */
  effectiveFrom?: string;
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

const seedSettings = (): MarginSettings => ({ targetPct: 25, floorPct: 12 });
const mockSettings = () => readMock(MOCK_TARGETS_KEY, seedSettings);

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
  return { lines, rates: RATES, settings: mockSettings() };
}

/** The targets in force, with every active species listed. */
export async function getMarginTargets(): Promise<MarginTargets> {
  if (!USE_MOCK_API) return api.get<MarginTargets>(TARGETS);
  const species = await listSpecies();
  const saved = mockSettings();
  return {
    targetPct: saved.targetPct,
    minimumPct: saved.floorPct,
    warnWithinPts: saved.warnWithinPts,
    speciesTargets: species
      .filter((s) => s.active)
      .map((s, i) => ({ speciesId: s.id ?? i + 1, species: s.nameEn, targetPct: saved.speciesTargets?.[s.nameEn] })),
  };
}

/** Saves the targets from today; earlier targets are kept by the backend. */
export async function saveMarginTargets(input: MarginTargets): Promise<void> {
  if (!USE_MOCK_API) {
    await api.put<MarginTargets>(TARGETS, input);
    return;
  }
  await mockDelay(300);
  const speciesTargets: Record<string, number> = {};
  for (const s of input.speciesTargets) if (s.targetPct !== undefined) speciesTargets[s.species] = s.targetPct;
  writeMock<MarginSettings>(MOCK_TARGETS_KEY, {
    targetPct: input.targetPct,
    floorPct: input.minimumPct,
    warnWithinPts: input.warnWithinPts,
    speciesTargets,
  });
}
