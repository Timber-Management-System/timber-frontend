import type { ProtectedSpecies } from '../types/species';

// TEMPORARY mock data. Replace with real backend calls later.
let species: ProtectedSpecies[] = [
  { id: 1, name: 'Ebony', reason: 'Endangered species', active: true },
  { id: 2, name: 'Satinwood', reason: 'Restricted by forest law', active: true },
];

let nextId = 3;

/** Why a change was refused (shown through i18n: protectedSpecies.errors.<code>). */
export type SpeciesErrorCode = 'NAME_REQUIRED' | 'DUPLICATE' | 'REASON_REQUIRED' | 'NOT_FOUND';

export class SpeciesError extends Error {
  code: SpeciesErrorCode;
  constructor(code: SpeciesErrorCode) {
    super(code);
    this.code = code;
  }
}

export async function getSpecies(): Promise<ProtectedSpecies[]> {
  return species;
}

export async function addSpecies(name: string, reason: string): Promise<ProtectedSpecies> {
  const trimmed = name.trim();
  if (!trimmed) throw new SpeciesError('NAME_REQUIRED');
  if (species.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
    throw new SpeciesError('DUPLICATE');
  }

  const created: ProtectedSpecies = { id: nextId++, name: trimmed, reason: reason.trim(), active: true };
  species = [...species, created];
  return created;
}

/**
 * BR-09: nothing is deleted. Deactivating needs a reason; reactivating puts the species back on the list.
 * FR-12 only blocks felling for species that are active.
 */
export async function setSpeciesActive(id: number, active: boolean, reason = ''): Promise<ProtectedSpecies> {
  const item = species.find((s) => s.id === id);
  if (!item) throw new SpeciesError('NOT_FOUND');
  if (!active && !reason.trim()) throw new SpeciesError('REASON_REQUIRED');

  const updated: ProtectedSpecies = {
    ...item,
    active,
    deactivateReason: active ? undefined : reason.trim(),
  };
  species = species.map((s) => (s.id === id ? updated : s));
  return updated;
}
