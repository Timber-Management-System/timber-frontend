/**
 * GET /field-capture/reference (backend FR-19) → the ReferenceData the capture forms use.
 * Pure, with relative imports only, so `npm test` can load it.
 *
 * A capture "site" is one lot: entries are sent with the lot id as siteId, and the backend files a tree survey
 * on that lot. Each lot carries the number of the permit that covers it, for the quota shown on the forms.
 */
import type { ReferenceData } from '../types/offline-capture.types';

/** The backend's answer (only the fields the forms use). */
export interface BackendReference {
  serverTime: string;
  permits: { id: number; permitNo: string; lotIds?: number[]; quotaLeftM3?: number | null }[];
  lots: { id: number; lotNo: string; siteCode?: string; siteName?: string }[];
  species: { code: string; commonName: string; isProtected: boolean; nameSi?: string | null; nameTa?: string | null }[];
}

export function toReferenceData(b: BackendReference): ReferenceData {
  const permitOfLot = new Map<number, string>();
  for (const permit of b.permits) {
    for (const lotId of permit.lotIds ?? []) if (!permitOfLot.has(lotId)) permitOfLot.set(lotId, permit.permitNo);
  }
  return {
    sites: b.lots.map((lot) => ({
      id: String(lot.id),
      label: `${lot.siteName ?? lot.siteCode ?? ''} – ${lot.lotNo}`,
      permitRef: permitOfLot.get(lot.id) ?? '',
    })),
    species: b.species.map((s) => ({
      code: s.code,
      names: { en: s.commonName, si: s.nameSi ?? '', ta: s.nameTa ?? '' },
      protectedSpecies: s.isProtected,
    })),
    quotas: b.permits
      .filter((p) => p.quotaLeftM3 != null)
      .map((p) => ({ permitRef: p.permitNo, quotaLeftM3: Number(p.quotaLeftM3) })),
    fetchedAt: b.serverTime,
  };
}
