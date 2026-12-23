/**
 * FR-11 · Tree survey – backend calls. Components never call fetch directly; they use these functions.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 * No delete: survey records are corrected, never removed (BR-09).
 */
import { listAllSiteLots, siteLotName } from '@/modules/site-tree/fr-10-site-lot';
import { ApiError, api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  SurveyTree,
  SurveyTreeInput,
  TreeFormValues,
  TreeStatus,
  TreeSurveyFilters,
} from '../types/tree-survey.types';

/** Backend: site/fr11_tree_survey (TreeSurveyController). */
const ENDPOINT = '/site-tree/trees';
const MOCK_KEY = 'site-tree.fr11.trees.v3';

export interface SpeciesOption {
  name: string;
  protected?: boolean;
}

export interface TreeFormOptions {
  /** Active species from master data (FR-57) with the BR-02 protected flag. */
  species: SpeciesOption[];
  /** Open FR-10 lots: value = lot id, label = "Site / Lot". */
  lots: { value: string; label: string }[];
}

/** Mock species list; the backend sends the master data list through getTreeFormOptions(). */
export const SPECIES: SpeciesOption[] = [
  { name: 'Teak' },
  { name: 'Mahogany' },
  { name: 'Hora' },
  { name: 'Nadun' },
  { name: 'Jak' },
  { name: 'Eucalyptus' },
  { name: 'Ebony (Kaluwara)', protected: true },
  { name: 'Satinwood (Burutha)', protected: true },
];

export const isProtected = (species: string, list: SpeciesOption[] = SPECIES) =>
  list.some((s) => s.name === species && s.protected);

/** Species and open lots for the form and the filters. */
export async function getTreeFormOptions(): Promise<TreeFormOptions> {
  if (!USE_MOCK_API) {
    const options = await api.get<{
      species: { name: string; protectedSpecies: boolean }[];
      lots: { id: string; label: string }[];
    }>(`${ENDPOINT}/form-options`);
    return {
      species: options.species.map((s) => ({ name: s.name, protected: s.protectedSpecies })),
      lots: options.lots.map((l) => ({ value: l.id, label: l.label })),
    };
  }
  const lots = await listAllSiteLots();
  return { species: SPECIES, lots: lots.map((s) => ({ value: s.id, label: siteLotName(s) })) };
}

/**
 * Estimated volume (m³) = girth² × height ÷ 4π × form factor 0.5: the same estimate the backend saves
 * (BR-13 rounding there; two decimals here for the preview).
 */
export function estimateVolume(girthCm: number, heightM: number): number {
  const girthM = girthCm / 100;
  return Math.round(((girthM * girthM * heightM) / (4 * Math.PI)) * 0.5 * 100) / 100;
}

/** TREE-035 after TREE-034. */
export function nextTreeId(all: Pick<SurveyTree, 'treeId'>[]): string {
  const max = all.reduce((m, t) => Math.max(m, Number(t.treeId.replace(/\D/g, '')) || 0), 0);
  return `TREE-${String(max + 1).padStart(3, '0')}`;
}

function tree(
  id: string,
  treeId: string,
  species: string,
  girth: number,
  height: number,
  latitude: number,
  longitude: number,
  surveyedBy: string,
  status: TreeStatus,
  site: { id: string; name: string } = { id: '4', name: 'Kegalle Block B / Lot 4' },
  photo = 'photo.jpg',
): SurveyTree {
  return {
    id,
    treeId,
    siteLotId: site.id,
    siteLot: site.name,
    species,
    girth,
    height,
    volume: estimateVolume(girth, height),
    latitude,
    longitude,
    photo,
    notes: '',
    surveyedBy,
    surveyedAt: '2026-11-24T09:30:00.000Z',
    status,
  };
}

/**
 * Sample sites: the FR-10 sample lots (same ids, names, places and tree counts), each with the
 * species its FR-05 permit allows, so the survey, the approvals and the felling records agree.
 */
const SAMPLE_SITES = [
  {
    id: '1',
    name: 'Ratnapura South Lot A / Lot 1',
    latitude: 6.6828,
    longitude: 80.3992,
    trees: 64,
    species: ['Teak'],
  },
  {
    id: '2',
    name: 'Ratnapura South Lot A / Lot 2',
    latitude: 6.6871,
    longitude: 80.4057,
    trees: 22,
    species: ['Teak'],
  },
  {
    id: '3',
    name: 'Kalutara Ridge Block 2 / Lot 1',
    latitude: 6.7156,
    longitude: 80.0624,
    trees: 31,
    species: ['Mahogany'],
  },
  {
    id: '4',
    name: 'Kegalle Block B / Lot 4',
    latitude: 7.0447,
    longitude: 80.2551,
    trees: 41,
    species: ['Hora', 'Teak'],
  },
  {
    id: '5',
    name: 'Kegalle Block B / Lot 6',
    latitude: 7.0461,
    longitude: 80.2603,
    trees: 18,
    species: ['Hora', 'Teak'],
  },
  {
    id: '7',
    name: 'Galle Forest Fringe / Lot 2',
    latitude: 6.3012,
    longitude: 80.3234,
    trees: 12,
    species: ['Mahogany'],
  },
];

/** A small repeatable "random" generator, so the sample trees are the same on every load. */
function sampleRandom(seedValue: number) {
  let a = seedValue;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_STATUSES: TreeStatus[] = [
  'APPROVED',
  'PENDING_APPROVAL',
  'APPROVED',
  'PENDING_APPROVAL',
  'REJECTED',
  'FELLED',
];
/** Demo users who survey trees: the field team and the forestry supervisor. */
const SAMPLE_SURVEYORS = ['Kasun Silva', 'Asela Silva'];

function seed(): SurveyTree[] {
  const site = { id: '4', name: 'Kegalle Block B / Lot 4' };
  const trees = [
    tree('1', 'TREE-025', 'Teak', 148, 18.5, 7.0441, 80.2549, 'Kasun Silva', 'FELLED', site),
    tree('2', 'TREE-031', 'Teak', 176, 21, 7.0443, 80.2553, 'Kasun Silva', 'APPROVED', site),
    tree('3', 'TREE-032', 'Hora', 132, 16, 7.0449, 80.2556, 'Asela Silva', 'PENDING_APPROVAL', site),
    tree('4', 'TREE-033', 'Ebony (Kaluwara)', 95, 12, 7.0452, 80.2551, 'Asela Silva', 'PROTECTED', site),
    tree('5', 'TREE-034', 'Teak', 120, 15.5, 7.0447, 80.2559, 'Asela Silva', 'REJECTED', site),
  ];
  // Repeatable sample trees spread around each sample lot (about 300 m across). Most are the
  // permit's species; now and then a protected tree stands among them (BR-02).
  const random = sampleRandom(2026);
  const protectedSpecies = SPECIES.filter((sp) => sp.protected).map((sp) => sp.name);
  for (const lot of SAMPLE_SITES) {
    const count = lot.id === '4' ? lot.trees - 5 : lot.trees;
    for (let i = 0; i < count; i++) {
      const n = trees.length + 1;
      const roll = random();
      const species =
        roll < 0.06
          ? protectedSpecies[Math.floor(random() * protectedSpecies.length)]
          : lot.species[Math.floor(random() * lot.species.length)];
      const status = isProtected(species)
        ? 'PROTECTED'
        : SAMPLE_STATUSES[Math.floor(random() * SAMPLE_STATUSES.length)];
      trees.push(
        tree(
          String(n),
          `TREE-${String(n + 25).padStart(3, '0')}`,
          species,
          Math.round(80 + random() * 110),
          Math.round((10 + random() * 14) * 2) / 2,
          Number((lot.latitude + (random() - 0.5) * 0.006).toFixed(6)),
          Number((lot.longitude + (random() - 0.5) * 0.006).toFixed(6)),
          SAMPLE_SURVEYORS[Math.floor(random() * SAMPLE_SURVEYORS.length)],
          status,
          { id: lot.id, name: lot.name },
        ),
      );
    }
  }
  return trees;
}

function matches(t: SurveyTree, f: TreeSurveyFilters): boolean {
  return (
    (!f.siteLotId || t.siteLotId === f.siteLotId) &&
    (!f.species || t.species === f.species) &&
    (!f.status || t.status === f.status) &&
    (!f.surveyedBy || t.surveyedBy === f.surveyedBy)
  );
}

/** A protected species is saved as Protected and blocked from felling (BR-02); others wait for approval (FR-12). */
const statusFor = (species: string): TreeStatus => (isProtected(species) ? 'PROTECTED' : 'PENDING_APPROVAL');

/** What the backend sends: empty text fields are left out of the JSON. */
type TreeView = Omit<SurveyTree, 'photo' | 'notes' | 'surveyedBy'> & {
  photo?: string;
  notes?: string;
  surveyedBy?: string;
};

function fromView(v: TreeView): SurveyTree {
  return { ...v, photo: v.photo ?? '', notes: v.notes ?? '', surveyedBy: v.surveyedBy ?? '' };
}

/** Only the fields the backend takes (TreeInput). */
function toBody(input: SurveyTreeInput, version?: number) {
  const { siteLotId, species, girth, height, latitude, longitude, photo, notes } = input;
  return { siteLotId, species, girth, height, latitude, longitude, photo, notes, version };
}

/** Sends the photo file of a saved tree. In mock mode only the file name is kept. */
export async function uploadTreePhoto(tree: SurveyTree, file: File): Promise<SurveyTree> {
  if (USE_MOCK_API) return tree;
  const form = new FormData();
  form.append('file', file);
  return fromView(await api.upload<TreeView>(`${ENDPOINT}/${encodeURIComponent(tree.id)}/photo`, form));
}

/** The stored photo of a tree (a same-site request, so the session cookie goes with it). */
export function treePhotoSrc(tree: SurveyTree): string | null {
  return !USE_MOCK_API && tree.photoFileId
    ? `/api/v1${ENDPOINT}/${encodeURIComponent(tree.id)}/photo?v=${tree.photoFileId}`
    : null;
}

/** Backend codes that belong to one form field: [field, i18n key]. */
const FIELD_ERRORS: Record<string, [keyof TreeFormValues, string]> = {
  UNKNOWN_LOT: ['siteLotId', 'treeSurvey.errors.unknownLot'],
  LOT_CLOSED: ['siteLotId', 'treeSurvey.errors.lotClosed'],
  UNKNOWN_SPECIES: ['species', 'treeSurvey.errors.unknownSpecies'],
};

/** Backend codes shown above the form. */
const FORM_ERRORS: Record<string, string> = {
  NOT_EDITABLE: 'treeSurvey.errors.notEditable',
  VERSION_CONFLICT: 'treeSurvey.errors.versionConflict',
};

/** Turns a failed save into a field error, a form message, or the general save error. */
export function treeSaveError(error: unknown): { field?: keyof TreeFormValues; key: string } {
  const code = error instanceof ApiError ? error.code : undefined;
  const field = code ? FIELD_ERRORS[code] : undefined;
  if (field) return { field: field[0], key: field[1] };
  return { key: (code && FORM_ERRORS[code]) || 'common.saveError' };
}

export async function listTrees(filters: TreeSurveyFilters): Promise<SurveyTree[]> {
  if (!USE_MOCK_API) return (await api.list<TreeView>(ENDPOINT, { ...filters })).map(fromView);
  await mockDelay();
  return readMock(MOCK_KEY, seed).filter((t) => matches(t, filters));
}

export async function listAllTrees(): Promise<SurveyTree[]> {
  return listTrees({ siteLotId: '', species: '', status: '', surveyedBy: '' });
}

export async function createTree(input: SurveyTreeInput, surveyedBy: string): Promise<SurveyTree> {
  if (!USE_MOCK_API) return fromView(await api.post<TreeView>(ENDPOINT, toBody(input)));
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const id = String(all.reduce((max, t) => Math.max(max, Number(t.id) || 0), 0) + 1);
  const created: SurveyTree = {
    ...input,
    id,
    treeId: nextTreeId(all),
    volume: estimateVolume(input.girth, input.height),
    surveyedBy,
    surveyedAt: new Date().toISOString(),
    status: statusFor(input.species),
  };
  writeMock(MOCK_KEY, [created, ...all]);
  return created;
}

/** Editing a rejected tree sends it back for approval. `version` = the version the user loaded. */
export async function updateTree(id: string, input: SurveyTreeInput, version?: number): Promise<SurveyTree> {
  if (!USE_MOCK_API) {
    return fromView(await api.put<TreeView>(`${ENDPOINT}/${encodeURIComponent(id)}`, toBody(input, version)));
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const current = all.find((t) => t.id === id);
  if (!current) throw new Error('NOT_FOUND');
  const updated: SurveyTree = {
    ...current,
    ...input,
    volume: estimateVolume(input.girth, input.height),
    status: statusFor(input.species),
  };
  writeMock(
    MOCK_KEY,
    all.map((t) => (t.id === id ? updated : t)),
  );
  return updated;
}

/**
 * FR-12 approves / rejects and FR-16 marks a tree felled (and back to approved when that record is voided).
 * Only the status changes; the survey record itself is never altered (BR-09).
 * With the backend, those modules change the status themselves (TreeSurveyService.changeStatus), so this
 * only reads the tree back; there is no endpoint that sets a status directly.
 */
export async function setTreeStatus(id: string, status: TreeStatus): Promise<SurveyTree> {
  if (!USE_MOCK_API) return fromView(await api.get<TreeView>(`${ENDPOINT}/${encodeURIComponent(id)}`));
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const current = all.find((t) => t.id === id);
  if (!current) throw new Error('NOT_FOUND');
  const updated: SurveyTree = { ...current, status };
  writeMock(
    MOCK_KEY,
    all.map((t) => (t.id === id ? updated : t)),
  );
  return updated;
}
