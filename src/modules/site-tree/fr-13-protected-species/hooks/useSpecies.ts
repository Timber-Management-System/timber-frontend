'use client';

import { useEffect, useState } from 'react';

import { addSpecies, getSpecies, updateSpecies } from '../api/species';
import type {
  ProtectedSpecies,
  SpeciesInput,
  SpeciesStatus,
} from '../types/species';

export function useSpecies(search: string, status: SpeciesStatus | '') {
  const [species, setSpecies] = useState<ProtectedSpecies[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getSpecies({ search, status }).then((data) => {
      if (active) {
        setSpecies(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [search, status]);

  async function refresh() {
    setSpecies(await getSpecies({ search, status }));
  }

  /** Both functions return an error message key, or null when the change was saved. */
  async function add(input: SpeciesInput): Promise<string | null> {
    try {
      await addSpecies(input);
      await refresh();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'common.saveError';
    }
  }

  async function update(id: number, input: SpeciesInput): Promise<string | null> {
    try {
      await updateSpecies(id, input);
      await refresh();
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'common.saveError';
    }
  }

  return { species, loading, add, update };
}