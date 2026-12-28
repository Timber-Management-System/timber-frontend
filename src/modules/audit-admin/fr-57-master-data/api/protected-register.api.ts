/**
 * S-22.3: GET /master-data/protected-species. Entries are added and changed through FR-13
 * (/site-tree/protected-species); this screen only adds the legal details and refused attempts.
 */
import { getSpecies as getProtectedList } from '@/modules/site-tree/fr-13-protected-species';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';

import type { RegisterRow } from '../types/protected-register.types';

export async function listRegister(): Promise<RegisterRow[]> {
  if (!USE_MOCK_API) return api.get<RegisterRow[]>('/master-data/protected-species');
  const list = await getProtectedList();
  return list.map((s) => ({
    entryId: s.id,
    code: s.code,
    name: s.name,
    scientificName: s.scientificName,
    authority: s.authority,
    legalReference: s.reference,
    status: s.status,
    since: s.updatedAt,
    approvedBy: s.updatedBy,
    blockedAttempts: 0,
  }));
}
