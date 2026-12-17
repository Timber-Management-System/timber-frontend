/**
 * FR-13 · Protected species – backend calls. Kept in the shared mock store while the mock is on,
 * so FR-11 (survey), FR-12 (approval checks) and this page read the same list.
 *
 * Backend (site/fr13_protected_species, ProtectedSpeciesController):
 *   GET /site-tree/protected-species (paged)   POST /site-tree/protected-species
 *   PUT /site-tree/protected-species/{id}  { ...input, reason, version }
 * The backend counts the surveyed trees, keeps the master data flag in step and flags / releases the trees.
 * The names and statuses below are SAMPLES to test the screens, not the legal list.
 */
import { listAllTrees } from '@/modules/site-tree/fr-11-tree-survey';
import { ApiError, api, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type { ProtectedSpecies, SpeciesInput, SpeciesStatus } from '../types/species';

const ENDPOINT = '/site-tree/protected-species';
const MOCK_KEY = 'site-tree.fr13.species.v2';

type Row = [string, string, SpeciesStatus, ProtectedSpecies['authority'], string, string];
const SAMPLE: Row[] = [
  ['Ebony', 'Diospyros ebenum', 'PROTECTED', 'FOREST', 'Forest Ordinance s.20', '2026-11-05'],
  ['Satinwood', 'Chloroxylon swietenia', 'PROTECTED', 'FOREST', 'Forest Ordinance s.20', '2026-11-05'],
  ['Calamander', 'Diospyros quaesita', 'PROTECTED', 'WILDLIFE', 'FFPO Schedule', '2026-11-02'],
  ['Ironwood', 'Mesua ferrea', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-28'],
  // Restricted, not protected: FP-2026-004 is a permit that names it.
  ['Nadun', 'Pericopsis mooniana', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-25'],
  ['Milla', 'Vitex pinnata', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-20'],
  ['Halmilla', 'Berrya cordifolia', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-18'],
  ['Palu', 'Manilkara hexandra', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-15'],
  ['Weera', 'Drypetes sepiaria', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-12'],
  ['Kumbuk', 'Terminalia arjuna', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-10'],
  ['Domba', 'Calophyllum inophyllum', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-08'],
  ['Mee', 'Madhuca longifolia', 'RESTRICTED', 'OTHER', 'Divisional circular 04/2026', '2026-10-05'],
  ['Kon', 'Schleichera oleosa', 'RESTRICTED', 'FOREST', 'Forest Ordinance s.21', '2026-10-02'],
  ['Sapu', 'Michelia champaca', 'DELISTED', 'OTHER', 'Divisional circular 04/2026', '2026-09-28'],
];

function seed(): ProtectedSpecies[] {
  return SAMPLE.map(([name, scientificName, status, authority, reference, updatedAt], i) => ({
    id: i + 1,
    name,
    scientificName,
    status,
    authority,
    reference,
    treesFlagged: 0,
    updatedAt,
    updatedBy: 'Nimal Perera',
    history: [{ action: 'ADDED', by: 'Nimal Perera', at: `${updatedAt}T09:00:00+05:30`, note: '', to: status }],
  }));
}

const read = () => readMock<ProtectedSpecies[]>(MOCK_KEY, seed);
const write = (list: ProtectedSpecies[]) => writeMock(MOCK_KEY, list);

/** "Ebony (Kaluwara)" → "ebony". */
const key = (name: string) =>
  name
    .replace(/\s*\(.*\)\s*$/, '')
    .trim()
    .toLowerCase();

/** Backend error codes as the page's i18n keys (the form shows them as they are). */
const SERVER_ERRORS: Record<string, string> = {
  DUPLICATE: 'speciesPage.error.duplicate',
  UNKNOWN_SPECIES: 'speciesPage.error.unknownSpecies',
  REASON_REQUIRED: 'speciesPage.error.reason',
  NOT_FOUND: 'speciesPage.error.notFound',
  VERSION_CONFLICT: 'speciesPage.error.versionConflict',
};

async function saveOnServer(request: () => Promise<ProtectedSpecies>): Promise<ProtectedSpecies> {
  try {
    return await request();
  } catch (e) {
    const key = e instanceof ApiError && e.code ? SERVER_ERRORS[e.code] : undefined;
    throw key ? new Error(key) : e;
  }
}

/** The list, A–Z. Used by FR-12 for BR-02. */
export async function getSpecies(): Promise<ProtectedSpecies[]> {
  if (!USE_MOCK_API) return api.list<ProtectedSpecies>(ENDPOINT);
  return read().sort((a, b) => a.name.localeCompare(b.name));
}

/** The list with the number of surveyed trees (FR-11) of each species, for the page. */
export async function listSpeciesWithCounts(): Promise<ProtectedSpecies[]> {
  if (!USE_MOCK_API) return getSpecies(); // the backend counts the trees
  const [list, trees] = await Promise.all([getSpecies(), listAllTrees()]);
  if (USE_MOCK_API) await mockDelay();
  const counts = new Map<string, number>();
  for (const tree of trees) counts.set(key(tree.species), (counts.get(key(tree.species)) ?? 0) + 1);
  return list.map((s) => ({ ...s, treesFlagged: counts.get(key(s.name)) ?? 0 }));
}

function clean(input: SpeciesInput): SpeciesInput {
  return {
    ...input,
    name: input.name.trim(),
    scientificName: input.scientificName.trim(),
    reference: input.reference.trim(),
  };
}

function checkName(list: ProtectedSpecies[], name: string, ignoreId?: number) {
  if (!name) throw new Error('validation.required');
  if (list.some((s) => s.id !== ignoreId && key(s.name) === key(name))) throw new Error('speciesPage.error.duplicate');
}

export async function addSpecies(input: SpeciesInput, by: string): Promise<ProtectedSpecies> {
  const data = clean(input);
  if (!USE_MOCK_API) return saveOnServer(() => api.post<ProtectedSpecies>(ENDPOINT, data));
  await mockDelay();
  const list = read();
  checkName(list, data.name);
  const created: ProtectedSpecies = {
    ...data,
    id: Math.max(0, ...list.map((s) => s.id)) + 1,
    treesFlagged: 0,
    updatedAt: companyToday(),
    updatedBy: by,
    history: [{ action: 'ADDED', by, at: new Date().toISOString(), note: '', to: data.status }],
  };
  write([created, ...list]);
  return created;
}

export async function updateSpecies(
  id: number,
  input: SpeciesInput,
  reason: string,
  by: string,
  /** The version the user loaded; the backend refuses the save if someone saved in between. */
  version?: number,
): Promise<ProtectedSpecies> {
  const data = clean(input);
  if (!USE_MOCK_API) {
    return saveOnServer(() => api.put<ProtectedSpecies>(`${ENDPOINT}/${id}`, { ...data, reason, version }));
  }
  await mockDelay();
  const list = read();
  const item = list.find((s) => s.id === id);
  if (!item) throw new Error('speciesPage.error.notFound');
  if (reason.trim().length < 10) throw new Error('speciesPage.error.reason');
  checkName(list, data.name, id);
  const changed = item.status !== data.status;
  const updated: ProtectedSpecies = {
    ...item,
    ...data,
    updatedAt: companyToday(),
    updatedBy: by,
    history: [
      ...item.history,
      {
        action: 'UPDATED',
        by,
        at: new Date().toISOString(),
        note: reason.trim(),
        ...(changed ? { from: item.status, to: data.status } : {}),
      },
    ],
  };
  write(list.map((s) => (s.id === id ? updated : s)));
  return updated;
}
