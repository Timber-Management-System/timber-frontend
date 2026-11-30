import type { ProtectedSpecies } from '../types/species';

// TEMPORARY mock data. Replace with real backend calls later.
let species: ProtectedSpecies[] = [
  { id: 1, name: 'Ebony', reason: 'Endangered species' },
  { id: 2, name: 'Satinwood', reason: 'Restricted by forest law' },
];

let nextId = 3;

export async function getSpecies(): Promise<ProtectedSpecies[]> {
  return species;
}

export async function addSpecies(
  name: string,
  reason: string,
): Promise<ProtectedSpecies> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Species name is required');
  }
  if (species.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
    throw new Error('This species is already protected');
  }

  const created: ProtectedSpecies = {
    id: nextId++,
    name: trimmed,
    reason: reason.trim(),
  };
  species = [...species, created];
  return created;
}

export async function removeSpecies(id: number): Promise<void> {
  species = species.filter((s) => s.id !== id);
}