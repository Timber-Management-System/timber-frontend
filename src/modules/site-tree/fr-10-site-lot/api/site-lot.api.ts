/**
 * FR-10 · Sites and lots – backend calls. Components never call fetch directly; they use these functions.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 * No delete: permit-linked records are corrected, never removed (BR-09).
 */
import { listFellingPermits } from '@/modules/licence-permit/fr-05-felling-permit';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type { SiteLot, SiteLotFilters, SiteLotInput } from '../types/site-lot.types';

/** TODO: confirm the path with the backend contract (sitetree/fr10_site_lot, docs/api/). */
const ENDPOINT = '/site-tree/sites';
const MOCK_KEY = 'site-tree.fr10.site-lots.v3';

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

/**
 * Felling permits a site can be linked to: the permits recorded in FR-05, so both screens use the
 * same numbers. Expired and rejected permits are left out (a new lot cannot be worked under them).
 */
export async function listPermitOptions(): Promise<string[]> {
  const permits = await listFellingPermits();
  return permits.filter((p) => p.status === 'ACTIVE' || p.status === 'PENDING').map((p) => p.permitNo);
}

/** Sample lots: the sites and lots of the FR-05 sample permits, so FR-05, FR-06 and FR-10 agree. */
function seed(): SiteLot[] {
  return [
    {
      id: '1',
      siteName: 'Ratnapura South Lot A',
      lotNumber: 'Lot 1',
      district: 'Ratnapura',
      gnDivision: 'Pelmadulla',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 12.5,
      permit: 'FP-2026-001',
      accessNotes: 'Dry-season road only',
      latitude: 6.6828,
      longitude: 80.3992,
      status: 'ACTIVE',
      treeCount: 64,
    },
    {
      id: '2',
      siteName: 'Ratnapura South Lot A',
      lotNumber: 'Lot 2',
      district: 'Ratnapura',
      gnDivision: 'Pelmadulla',
      owner: 'R. Bandara',
      ownershipType: 'PRIVATE',
      area: 4.2,
      permit: 'FP-2026-001',
      accessNotes: '',
      latitude: 6.6871,
      longitude: 80.4057,
      status: 'ACTIVE',
      treeCount: 22,
    },
    {
      id: '3',
      siteName: 'Kalutara Ridge Block 2',
      lotNumber: 'Lot 1',
      district: 'Kalutara',
      gnDivision: 'Horana',
      owner: 'Lanka Estates (Pvt) Ltd',
      ownershipType: 'LEASED',
      area: 6.8,
      permit: 'FP-2026-002',
      accessNotes: 'Narrow lane, small trucks only',
      latitude: 6.7156,
      longitude: 80.0624,
      status: 'ACTIVE',
      treeCount: 31,
    },
    {
      id: '4',
      siteName: 'Kegalle Block B',
      lotNumber: 'Lot 4',
      district: 'Kegalle',
      gnDivision: 'Ruwanwella',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 8,
      permit: 'FP-2026-003',
      accessNotes: '',
      latitude: 7.0447,
      longitude: 80.2551,
      status: 'ACTIVE',
      treeCount: 41,
    },
    {
      id: '5',
      siteName: 'Kegalle Block B',
      lotNumber: 'Lot 6',
      district: 'Kegalle',
      gnDivision: 'Ruwanwella',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 9.4,
      permit: 'FP-2026-003',
      accessNotes: 'Road access in all seasons',
      latitude: 7.0461,
      longitude: 80.2603,
      status: 'ACTIVE',
      treeCount: 18,
    },
    {
      id: '6',
      siteName: 'Matara Lowland Reserve',
      lotNumber: 'Lot 1',
      district: 'Matara',
      gnDivision: 'Akuressa',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 15,
      permit: 'FP-2026-004',
      accessNotes: '',
      latitude: 6.1013,
      longitude: 80.4762,
      status: 'SURVEY_PENDING',
      treeCount: 0,
    },
    {
      id: '7',
      siteName: 'Galle Forest Fringe',
      lotNumber: 'Lot 2',
      district: 'Galle',
      gnDivision: 'Hiniduma',
      owner: 'W. Jayawardena',
      ownershipType: 'PRIVATE',
      area: 3.1,
      permit: 'FP-2026-005',
      accessNotes: '',
      latitude: 6.3012,
      longitude: 80.3234,
      status: 'QUOTA_USED',
      treeCount: 12,
    },
    {
      id: '8',
      siteName: 'Kegalle Block B',
      lotNumber: 'Lot 5',
      district: 'Kegalle',
      gnDivision: 'Ruwanwella',
      owner: 'State forest',
      ownershipType: 'STATE',
      area: 7.2,
      permit: 'FP-2026-006',
      accessNotes: 'Waiting for the permit (FR-05)',
      latitude: 7.0482,
      longitude: 80.2577,
      status: 'SURVEY_PENDING',
      treeCount: 0,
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
