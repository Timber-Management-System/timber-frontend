/**
 * Reference data the capture forms need (sites, species, permit quota left). It is fetched while online
 * and saved on the device, so the forms keep working without a connection. The quota shown offline is the
 * value from the last sync; the server re-checks it when each entry syncs (BR-01).
 */
import { listSpecies } from '@/modules/audit-admin/fr-57-master-data';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay } from '@/shared/lib/mock-store';

import type { CaptureSite, ReferenceData } from '../types/offline-capture.types';

import { mockQuotas } from './mock-server';
import { type BackendReference, toReferenceData } from './reference-mapper';

/** Backend FR-19: permits, lots, species and quota left, for the forms to use offline. */
const ENDPOINT = '/field-capture/reference';
const CACHE_KEY = 'tms-fr19:reference';

/**
 * Sample sites and their felling permits (same values as FR-10 Sites and lots).
 * TODO: read them from FR-10 once it exports a read-only list.
 */
const MOCK_SITES: CaptureSite[] = [
  { id: '1', label: 'Site A – Lot 4', permitRef: 'PER-010' },
  { id: '2', label: 'Site A – Lot 6', permitRef: 'PER-012' },
  { id: '3', label: 'Site B – Lot 1', permitRef: 'PER-011' },
  { id: '4', label: 'Site C – Lot 2', permitRef: 'PER-013' },
];

/** The copy saved on this device, or null before the first time online. */
export function readCachedReference(): ReferenceData | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ReferenceData) : null;
  } catch {
    return null;
  }
}

function saveCachedReference(data: ReferenceData): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // storage full or blocked: the forms still work with the data in memory
  }
}

/** Downloads fresh reference data and saves it on the device. Call only when online. */
export async function refreshReference(): Promise<ReferenceData> {
  let data: ReferenceData;
  if (!USE_MOCK_API) {
    data = toReferenceData(await api.get<BackendReference>(ENDPOINT));
  } else {
    await mockDelay(200);
    const species = await listSpecies();
    const quotas = mockQuotas();
    data = {
      sites: MOCK_SITES,
      species: species
        .filter((s) => s.active)
        .map((s) => ({
          code: s.code,
          names: { en: s.nameEn, si: s.nameSi, ta: s.nameTa },
          protectedSpecies: s.protectedSpecies,
        })),
      quotas: Object.entries(quotas).map(([permitRef, quotaLeftM3]) => ({ permitRef, quotaLeftM3 })),
      fetchedAt: new Date().toISOString(),
    };
  }
  saveCachedReference(data);
  return data;
}
