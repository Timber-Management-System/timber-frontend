import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-02: protected species can never be selected for felling (FR-11, FR-12, FR-13, FR-15, FR-16).
 *
 * The protected list comes from master data (FR-13 / FR-57). Names are compared without case or
 * extra spaces, so "Ebony", " ebony " and "EBONY" are the same species. The backend has the final say.
 */
const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export function isProtectedSpecies(species: string, protectedSpecies: readonly string[]): boolean {
  const name = normalise(species);
  return name !== '' && protectedSpecies.some((p) => normalise(p) === name);
}

export function checkNotProtectedSpecies(input: { species: string; protectedSpecies: readonly string[] }): RuleResult {
  if (isProtectedSpecies(input.species, input.protectedSpecies)) {
    return fail('BR-02', 'SPECIES_PROTECTED', 'rules.br02.speciesProtected', { species: input.species.trim() });
  }
  return pass();
}

/** Checks a list (e.g. the species on a permit); fails on the first protected one. */
export function checkNoProtectedSpecies(input: {
  species: readonly string[];
  protectedSpecies: readonly string[];
}): RuleResult {
  for (const species of input.species) {
    const result = checkNotProtectedSpecies({ species, protectedSpecies: input.protectedSpecies });
    if (!result.ok) return result;
  }
  return pass();
}
