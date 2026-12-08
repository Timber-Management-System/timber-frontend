import type {
  ProtectedSpecies,
  SpeciesInput,
  SpeciesStatus,
} from '../types/species';

// TEMPORARY mock data. The names and statuses are SAMPLES to test the screen,
// not the real legal list. Replace with real backend calls later.
const species: ProtectedSpecies[] = [
  { id: 1, name: 'Ebony', scientificName: 'Diospyros ebenum', status: 'PROTECTED', authority: 'FOREST', treesFlagged: 12, updatedAt: '2026-11-05' },
  { id: 2, name: 'Satinwood', scientificName: 'Chloroxylon swietenia', status: 'PROTECTED', authority: 'FOREST', treesFlagged: 4, updatedAt: '2026-11-05' },
  { id: 3, name: 'Calamander', scientificName: 'Diospyros quaesita', status: 'PROTECTED', authority: 'WILDLIFE', treesFlagged: 2, updatedAt: '2026-11-02' },
  { id: 4, name: 'Ironwood', scientificName: 'Mesua ferrea', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 7, updatedAt: '2026-10-28' },
  { id: 5, name: 'Nadun', scientificName: 'Pericopsis mooniana', status: 'PROTECTED', authority: 'FOREST', treesFlagged: 3, updatedAt: '2026-10-25' },
  { id: 6, name: 'Milla', scientificName: 'Vitex pinnata', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 5, updatedAt: '2026-10-20' },
  { id: 7, name: 'Halmilla', scientificName: 'Berrya cordifolia', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 1, updatedAt: '2026-10-18' },
  { id: 8, name: 'Palu', scientificName: 'Manilkara hexandra', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 6, updatedAt: '2026-10-15' },
  { id: 9, name: 'Weera', scientificName: 'Drypetes sepiaria', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 2, updatedAt: '2026-10-12' },
  { id: 10, name: 'Kumbuk', scientificName: 'Terminalia arjuna', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 0, updatedAt: '2026-10-10' },
  { id: 11, name: 'Domba', scientificName: 'Calophyllum inophyllum', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 3, updatedAt: '2026-10-08' },
  { id: 12, name: 'Mee', scientificName: 'Madhuca longifolia', status: 'RESTRICTED', authority: 'OTHER', treesFlagged: 1, updatedAt: '2026-10-05' },
  { id: 13, name: 'Kon', scientificName: 'Schleichera oleosa', status: 'RESTRICTED', authority: 'FOREST', treesFlagged: 2, updatedAt: '2026-10-02' },
  { id: 14, name: 'Sapu', scientificName: 'Michelia champaca', status: 'RESTRICTED', authority: 'OTHER', treesFlagged: 0, updatedAt: '2026-09-28' },
];

let nextId = 15;

function today(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

function isDuplicate(name: string, ignoreId?: number): boolean {
  return species.some(
    (s) => s.id !== ignoreId && s.name.toLowerCase() === name.toLowerCase(),
  );
}

export async function getSpecies(
  filters: { search?: string; status?: SpeciesStatus | '' } = {},
): Promise<ProtectedSpecies[]> {
  const q = (filters.search ?? '').trim().toLowerCase();

  return species
    .filter((s) => !filters.status || s.status === filters.status)
    .filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.scientificName.toLowerCase().includes(q),
    )
    .map((s) => ({ ...s }));
}

export async function addSpecies(input: SpeciesInput): Promise<ProtectedSpecies> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('validation.required');
  }
  if (isDuplicate(name)) {
    throw new Error('speciesPage.error.duplicate');
  }

  const created: ProtectedSpecies = {
    ...input,
    name,
    scientificName: input.scientificName.trim(),
    id: nextId++,
    treesFlagged: 0,
    updatedAt: today(),
  };
  species.unshift(created);
  return { ...created };
}

export async function updateSpecies(
  id: number,
  input: SpeciesInput,
): Promise<ProtectedSpecies> {
  const item = species.find((s) => s.id === id);
  if (!item) {
    throw new Error('speciesPage.error.notFound');
  }
  const name = input.name.trim();
  if (!name) {
    throw new Error('validation.required');
  }
  if (isDuplicate(name, id)) {
    throw new Error('speciesPage.error.duplicate');
  }

  item.name = name;
  item.scientificName = input.scientificName.trim();
  item.status = input.status;
  item.authority = input.authority;
  item.updatedAt = today();
  return { ...item };
}