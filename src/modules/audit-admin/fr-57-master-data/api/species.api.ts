/**
 * FR-57 species: backend calls. Components never call fetch directly; they use these functions.
 *
 * While NEXT_PUBLIC_USE_MOCK_API=true the functions use sample data kept in the browser
 * (src/shared/lib/mock-store.ts). Replace ENDPOINT with the real path from the backend contract
 * (docs/api/): don't invent it.
 *
 * There is no delete function on purpose (BR-09): a species is deactivated with a reason, and
 * deactivated species stay in reports. The backend must refuse a delete too.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  Species,
  SpeciesErrorCode,
  SpeciesFilters,
  SpeciesInput,
  SpeciesSummary,
  SpeciesUsage,
} from '../types/species.types';

const ENDPOINT = '/master-data/species'; // SDD 10.3
const MOCK_KEY = 'master-data-species';

const GRADES = ['A', 'B', 'C', 'Reject'];
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/**
 * [code, English, Sinhala, Tamil, scientific, trade group, protected] SAMPLE values for development only.
 * Real names and legal status come from the client's master data. Empty names are filled in by the admin.
 */
const SEED_ROWS: Array<[string, string, string, string, string, string, boolean]> = [
  ['TEK', 'Teak', 'තේක්ක', 'தேக்கு', 'Tectona grandis', 'Hardwood – class 1', false],
  ['MAH', 'Mahogany', 'මහෝගනී', 'மகோகனி', 'Swietenia macrophylla', 'Hardwood – class 1', false],
  ['JAK', 'Jak', 'කොස්', 'பலா', 'Artocarpus heterophyllus', 'Hardwood – class 2', false],
  ['NED', 'Nedun', 'නෙදුන්', '', 'Pericopsis mooniana', 'Hardwood – class 1', false],
  ['KUM', 'Kumbuk', 'කුඹුක්', '', 'Terminalia arjuna', 'Hardwood – class 2', false],
  ['MOR', 'Mora', 'මෝර', '', 'Mora excelsa', 'Hardwood – class 2', false],
  ['PAL', 'Palu', 'පළු', '', 'Manilkara hexandra', 'Hardwood – class 1', false],
  ['MIL', 'Milla', 'මිල්ල', '', 'Vitex altissima', 'Hardwood – class 2', false],
  ['HAL', 'Halmilla', 'හල්මිල්ල', '', 'Berrya cordifolia', 'Hardwood – class 2', false],
  ['KOL', 'Kolon', 'කොලොන්', '', 'Adina cordifolia', 'Hardwood – class 2', false],
  ['HOR', 'Hora', 'හොර', '', 'Dipterocarpus zeylanicus', 'Hardwood – class 2', false],
  ['DUN', 'Dun', 'දුන්', '', 'Shorea disticha', 'Hardwood – class 2', false],
  ['BUL', 'Bulu', '', '', 'Terminalia bellirica', 'Hardwood – class 2', false],
  ['DOM', 'Domba', 'දොඹ', '', 'Calophyllum inophyllum', 'Hardwood – class 2', false],
  ['EBO', 'Ebony', 'කළුවර', '', 'Diospyros ebenum', 'Hardwood – class 1', true],
  ['SAT', 'Satinwood', 'බුරුත', '', 'Chloroxylon swietenia', 'Hardwood – class 1', true],
  ['CAL', 'Calamander', '', '', 'Diospyros quaesita', 'Hardwood – class 1', true],
  ['IRO', 'Ironwood', 'නා', '', 'Mesua ferrea', 'Hardwood – class 1', true],
  ['WEE', 'Weera', 'වීර', '', 'Drypetes sepiaria', 'Hardwood – class 1', true],
  ['ALB', 'Albizia', '', '', 'Albizia falcataria', 'Plantation', false],
  ['RUB', 'Rubber', 'රබර්', 'ரப்பர்', 'Hevea brasiliensis', 'Plantation', false],
  ['PIN', 'Pine', 'පයින්', 'பைன்', 'Pinus caribaea', 'Softwood', false],
  ['EUC', 'Eucalyptus', 'යුකැලිප්ටස්', '', 'Eucalyptus grandis', 'Plantation', false],
  ['COC', 'Coconut', 'පොල්', 'தென்னை', 'Cocos nucifera', 'Plantation', false],
];

/** Sample usage numbers so the "Used in" card and the deactivate popup have something to show. */
function sampleUsage(i: number): SpeciesUsage {
  const base = (i * 7) % 11;
  return {
    fellingPermits: i < 3 ? 9 - i * 3 : base,
    surveyedTrees: i < 3 ? 412 - i * 150 : base * 12,
    logsInYard: i < 3 ? 186 - i * 60 : base * 4,
    stockItems: i < 3 ? 24 - i * 8 : base,
    priceListLines: i < 3 ? 18 - i * 5 : base > 4 ? 2 : 0,
  };
}

function seed(): Species[] {
  return SEED_ROWS.map(([code, nameEn, nameSi, nameTa, scientificName, tradeGroup, isProtected], i) => ({
    code,
    nameEn,
    nameSi,
    nameTa,
    scientificName,
    tradeGroup,
    airDryDensity: code === 'TEK' ? 650 : undefined,
    yieldTargetPct: code === 'TEK' ? 60 : undefined,
    allowedGrades: GRADES,
    protectedSpecies: isProtected,
    specialPermit: isProtected,
    legalReference: isProtected ? 'Forest Conservation Ordinance (sample)' : undefined,
    active: true,
    updatedAt: daysAgo(10 + i),
    usage: sampleUsage(i),
  }));
}

const readAll = () => readMock(MOCK_KEY, seed);

/** The backend sends the code in `code`; map any error to a code the UI can translate. */
export function speciesErrorCode(error: unknown): SpeciesErrorCode {
  const code = (error as { code?: string })?.code;
  return code === 'DUPLICATE_CODE' || code === 'PROTECTED_BY_REGISTER' || code === 'NOT_FOUND' ? code : 'UNKNOWN';
}

/** Filters the list in the page (there are only a few dozen species). */
export function filterSpecies(items: Species[], f: SpeciesFilters): Species[] {
  const q = f.search.trim().toLowerCase();
  return items.filter((s) => {
    if (q) {
      const hay = [s.code, s.nameEn, s.nameSi, s.nameTa, s.scientificName].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.status === 'active' && !s.active) return false;
    if (f.status === 'inactive' && s.active) return false;
    if (f.protection === 'protected' && !s.protectedSpecies) return false;
    if (f.protection === 'other' && s.protectedSpecies) return false;
    return true;
  });
}

/** All species, A to Z. Deactivated ones are included (they stay in reports). */
export async function listSpecies(): Promise<Species[]> {
  if (!USE_MOCK_API) return api.list<Species>(ENDPOINT);
  await mockDelay(200);
  return [...readAll()].sort((a, b) => a.nameEn.localeCompare(b.nameEn));
}

export async function getSpecies(code: string): Promise<Species> {
  if (!USE_MOCK_API) return api.get<Species>(`${ENDPOINT}/${encodeURIComponent(code)}`);
  await mockDelay(150);
  const found = readAll().find((s) => s.code.toLowerCase() === code.toLowerCase());
  if (!found) throw new MockApiError('NOT_FOUND', 404);
  return found;
}

/** Counts for the Species card on the hub (active species only). */
export async function getSpeciesSummary(): Promise<SpeciesSummary> {
  if (!USE_MOCK_API) return api.get<SpeciesSummary>(`${ENDPOINT}/summary`);
  await mockDelay(100);
  const active = readAll().filter((s) => s.active);
  return { total: active.length, protectedCount: active.filter((s) => s.protectedSpecies).length };
}

export async function createSpecies(input: SpeciesInput): Promise<Species> {
  if (!USE_MOCK_API) return api.post<Species>(ENDPOINT, input);
  await mockDelay();
  const all = readAll();
  if (all.some((s) => s.code === input.code)) throw new MockApiError('DUPLICATE_CODE', 409);
  const created: Species = {
    ...input,
    active: true,
    updatedAt: new Date().toISOString(),
    usage: { fellingPermits: 0, surveyedTrees: 0, logsInYard: 0, stockItems: 0, priceListLines: 0 },
  };
  writeMock(MOCK_KEY, [created, ...all]);
  return created;
}

/** The code can't change (other modules refer to it), so `input.code` is ignored. */
export async function updateSpecies(code: string, input: SpeciesInput): Promise<Species> {
  if (!USE_MOCK_API) return api.put<Species>(`${ENDPOINT}/${encodeURIComponent(code)}`, input);
  await mockDelay();
  return change(code, (s) => ({ ...s, ...input, code: s.code }));
}

/** Deactivate (with a reason) or reactivate. Deactivated species stay in reports. */
export async function setSpeciesActive(code: string, active: boolean, reason: string): Promise<Species> {
  if (!USE_MOCK_API) {
    return api.post<Species>(`${ENDPOINT}/${encodeURIComponent(code)}/${active ? 'reactivate' : 'deactivate'}`, {
      reason,
    });
  }
  await mockDelay();
  return change(code, (s) => ({ ...s, active, deactivationReason: active ? undefined : reason }));
}

function change(code: string, apply: (s: Species) => Species): Species {
  const all = readAll();
  const current = all.find((s) => s.code === code);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  const updated = { ...apply(current), updatedAt: new Date().toISOString() };
  writeMock(
    MOCK_KEY,
    all.map((s) => (s.code === code ? updated : s)),
  );
  return updated;
}
