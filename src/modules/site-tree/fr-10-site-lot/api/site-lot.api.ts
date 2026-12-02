/**
 * FR-10 · Sites and lots – backend calls. Components never call fetch directly; they use these functions.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 * No delete: permit-linked records are corrected, never removed (BR-09).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type { SiteLot, SiteLotFilters, SiteLotInput } from '../types/site-lot.types';

/** TODO: confirm the path with the backend contract (sitetree/fr10_site_lot, docs/api/). */
const ENDPOINT = '/site-tree/sites';
const MOCK_KEY = 'site-tree.fr10.site-lots.v2';

/** TODO: load from the district master data (FR-57) when it exists. */
export const DISTRICTS = [
  'Ampara',
  'Anuradhapura',
  'Badulla',
  'Batticaloa',
  'Colombo',
  'Galle',
  'Gampaha',
  'Hambantota',
  'Jaffna',
  'Kalutara',
  'Kandy',
  'Kegalle',
  'Kilinochchi',
  'Kurunegala',
  'Mannar',
  'Matale',
  'Matara',
  'Monaragala',
  'Mullaitivu',
  'Nuwara Eliya',
  'Polonnaruwa',
  'Puttalam',
  'Ratnapura',
  'Trincomalee',
  'Vavuniya',
];

/** TODO: load the approved felling permits from FR-05 when that module is ready. */
export const PERMITS = ['PER-010', 'PER-011', 'PER-012', 'PER-013'];

function seed(): SiteLot[] {
  return [
    {
      id: '1',
      siteName: 'Site A',
      lotNumber: 'Lot 4',
      district: 'Kegalle',
      gnDivision: 'Ruwanwella',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 12.5,
      permit: 'PER-010',
      accessNotes: 'Dry-season road only',
      latitude: 7.0447,
      longitude: 80.2551,
      status: 'ACTIVE',
      treeCount: 64,
    },
    {
      id: '2',
      siteName: 'Site A',
      lotNumber: 'Lot 6',
      district: 'Kegalle',
      gnDivision: 'Ruwanwella',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 8,
      permit: 'PER-012',
      accessNotes: '',
      latitude: 7.0461,
      longitude: 80.2603,
      status: 'QUOTA_USED',
      treeCount: 41,
    },
    {
      id: '3',
      siteName: 'Site B',
      lotNumber: 'Lot 1',
      district: 'Ratnapura',
      gnDivision: 'Pelmadulla',
      owner: 'R. Bandara',
      ownershipType: 'PRIVATE',
      area: 4.2,
      permit: 'PER-011',
      accessNotes: '',
      latitude: 6.6233,
      longitude: 80.5422,
      status: 'ACTIVE',
      treeCount: 22,
    },
    {
      id: '4',
      siteName: 'Site C',
      lotNumber: 'Lot 2',
      district: 'Monaragala',
      gnDivision: 'Buttala',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 15,
      permit: 'PER-013',
      accessNotes: 'Road access in all seasons',
      latitude: 6.7134,
      longitude: 81.2297,
      status: 'SURVEY_PENDING',
      treeCount: 0,
    },
    {
      id: '5',
      siteName: 'Site D',
      lotNumber: 'Lot 3',
      district: 'Kandy',
      gnDivision: 'Hanguranketha',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 9.4,
      permit: 'PER-010',
      accessNotes: '',
      latitude: 7.1502,
      longitude: 80.7712,
      status: 'ACTIVE',
      treeCount: 6,
    },
    {
      id: '6',
      siteName: 'Site E',
      lotNumber: 'Lot 1',
      district: 'Galle',
      gnDivision: 'Hiniduma',
      owner: 'W. Jayawardena',
      ownershipType: 'PRIVATE',
      area: 3.1,
      permit: 'PER-011',
      accessNotes: 'Narrow lane, small trucks only',
      latitude: 6.3012,
      longitude: 80.3234,
      status: 'ACTIVE',
      treeCount: 6,
    },
    {
      id: '7',
      siteName: 'Site F',
      lotNumber: 'Lot 5',
      district: 'Kurunegala',
      gnDivision: 'Polgahawela',
      owner: 'Lanka Estates (Pvt) Ltd',
      ownershipType: 'LEASED',
      area: 6.8,
      permit: 'PER-012',
      accessNotes: '',
      latitude: 7.3331,
      longitude: 80.3008,
      status: 'ACTIVE',
      treeCount: 5,
    },
  ];
}

function matches(s: SiteLot, f: SiteLotFilters): boolean {
  const q = f.search.trim().toLowerCase();
  const text = `${s.siteName} ${s.lotNumber} ${s.owner} ${s.district}`.toLowerCase();
  return (
    (!q || text.includes(q)) &&
    (!f.district || s.district === f.district) &&
    (!f.ownershipType || s.ownershipType === f.ownershipType) &&
    (!f.permit || s.permit === f.permit)
  );
}

export async function listSiteLots(filters: SiteLotFilters): Promise<SiteLot[]> {
  if (!USE_MOCK_API) return api.get<SiteLot[]>(ENDPOINT, { query: { ...filters } });
  await mockDelay();
  return readMock(MOCK_KEY, seed).filter((s) => matches(s, filters));
}

export async function createSiteLot(input: SiteLotInput): Promise<SiteLot> {
  if (!USE_MOCK_API) return api.post<SiteLot>(ENDPOINT, input);
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const id = String(all.reduce((max, s) => Math.max(max, Number(s.id) || 0), 0) + 1);
  const site: SiteLot = { ...input, id, status: 'SURVEY_PENDING', treeCount: 0 };
  writeMock(MOCK_KEY, [site, ...all]);
  return site;
}

export async function updateSiteLot(id: string, input: SiteLotInput): Promise<SiteLot> {
  if (!USE_MOCK_API) return api.put<SiteLot>(`${ENDPOINT}/${id}`, input);
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const current = all.find((s) => s.id === id);
  if (!current) throw new Error('NOT_FOUND');
  const site: SiteLot = { ...current, ...input };
  writeMock(
    MOCK_KEY,
    all.map((s) => (s.id === id ? site : s)),
  );
  return site;
}

/** For the duplicate check in the form (mock reads everything; the backend checks too). */
export async function listAllSiteLots(): Promise<SiteLot[]> {
  return listSiteLots({ search: '', district: '', ownershipType: '', permit: '' });
}
