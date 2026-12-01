/**
 * FR-11 · Tree survey – backend calls. Components never call fetch directly; they use these functions.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 * No delete: survey records are corrected, never removed (BR-09).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type { SurveyTree, SurveyTreeInput, TreeStatus, TreeSurveyFilters } from '../types/tree-survey.types';

/** TODO: confirm the path with the backend contract (docs/api/). */
const ENDPOINT = '/site-tree/trees';
const MOCK_KEY = 'site-tree.fr11.trees.v2';

/** TODO: load species and the protected list from master data (FR-57) / FR-13 when they are ready. */
export const SPECIES: { name: string; protected?: boolean }[] = [
  { name: 'Teak' },
  { name: 'Mahogany' },
  { name: 'Jak' },
  { name: 'Eucalyptus' },
  { name: 'Ebony (Kaluwara)', protected: true },
  { name: 'Satinwood (Burutha)', protected: true },
];

export const isProtected = (species: string) => SPECIES.some((s) => s.name === species && s.protected);

/**
 * Estimated volume (m³) = girth² × height ÷ 4π × form factor 0.5.
 * TODO: use the method set in master data (BR-13) when FR-57 provides it.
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
  site: { id: string; name: string } = { id: '1', name: 'Site A / Lot 4' },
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

/** Sample sites (same ids and places as the FR-10 sample data) with how many sample trees to scatter on each. */
const SAMPLE_SITES = [
  { id: '1', name: 'Site A / Lot 4', latitude: 7.0447, longitude: 80.2551, trees: 0 },
  { id: '2', name: 'Site A / Lot 6', latitude: 7.0461, longitude: 80.2603, trees: 7 },
  { id: '3', name: 'Site B / Lot 1', latitude: 6.6233, longitude: 80.5422, trees: 8 },
  { id: '5', name: 'Site D / Lot 3', latitude: 7.1502, longitude: 80.7712, trees: 6 },
  { id: '6', name: 'Site E / Lot 1', latitude: 6.3012, longitude: 80.3234, trees: 6 },
  { id: '7', name: 'Site F / Lot 5', latitude: 7.3331, longitude: 80.3008, trees: 5 },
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
const SAMPLE_SURVEYORS = ['K. Perera', 'A. Silva', 'N. Fernando'];

function seed(): SurveyTree[] {
  const trees = [
    tree('1', 'TREE-025', 'Teak', 148, 18.5, 7.0441, 80.2549, 'K. Perera', 'FELLED'),
    tree('2', 'TREE-031', 'Teak', 176, 21, 7.0443, 80.2553, 'K. Perera', 'APPROVED'),
    tree('3', 'TREE-032', 'Mahogany', 132, 16, 7.0449, 80.2556, 'A. Silva', 'PENDING_APPROVAL'),
    tree('4', 'TREE-033', 'Ebony (Kaluwara)', 95, 12, 7.0452, 80.2551, 'A. Silva', 'PROTECTED'),
    tree('5', 'TREE-034', 'Teak', 120, 15.5, 7.0447, 80.2559, 'A. Silva', 'REJECTED'),
  ];
  // Random-looking sample trees spread around each of the other sample sites (about 300 m across).
  const random = sampleRandom(2026);
  for (const site of SAMPLE_SITES) {
    for (let i = 0; i < site.trees; i++) {
      const n = trees.length + 1;
      const species = SPECIES[Math.floor(random() * SPECIES.length)];
      const status = species.protected ? 'PROTECTED' : SAMPLE_STATUSES[Math.floor(random() * SAMPLE_STATUSES.length)];
      trees.push(
        tree(
          String(n),
          `TREE-${String(n + 25).padStart(3, '0')}`,
          species.name,
          Math.round(80 + random() * 110),
          Math.round((10 + random() * 14) * 2) / 2,
          Number((site.latitude + (random() - 0.5) * 0.006).toFixed(6)),
          Number((site.longitude + (random() - 0.5) * 0.006).toFixed(6)),
          SAMPLE_SURVEYORS[Math.floor(random() * SAMPLE_SURVEYORS.length)],
          status,
          { id: site.id, name: site.name },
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

export async function listTrees(filters: TreeSurveyFilters): Promise<SurveyTree[]> {
  if (!USE_MOCK_API) return api.get<SurveyTree[]>(ENDPOINT, { query: { ...filters } });
  await mockDelay();
  return readMock(MOCK_KEY, seed).filter((t) => matches(t, filters));
}

export async function listAllTrees(): Promise<SurveyTree[]> {
  return listTrees({ siteLotId: '', species: '', status: '', surveyedBy: '' });
}

export async function createTree(input: SurveyTreeInput, surveyedBy: string): Promise<SurveyTree> {
  if (!USE_MOCK_API) return api.post<SurveyTree>(ENDPOINT, input);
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

/** Editing a rejected tree sends it back for approval. */
export async function updateTree(id: string, input: SurveyTreeInput): Promise<SurveyTree> {
  if (!USE_MOCK_API) return api.put<SurveyTree>(`${ENDPOINT}/${id}`, input);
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
