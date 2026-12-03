'use client';

/**
 * Loads the species list, or one species by code, with loading and error states.
 * `replace(species)` puts a saved record into the list at once, so the table updates without a reload.
 */
import { useCallback, useEffect, useState } from 'react';

import { getSpecies, listSpecies, speciesErrorCode } from '../api/species.api';
import type { Species, SpeciesErrorCode } from '../types/species.types';

export function useSpeciesList() {
  const [items, setItems] = useState<Species[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    listSpecies()
      .then((data) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const replace = useCallback((species: Species) => {
    setItems((list) =>
      list.some((s) => s.code === species.code)
        ? list.map((s) => (s.code === species.code ? species : s))
        : [species, ...list],
    );
  }, []);

  return { items, loading, error, replace };
}

export function useSpecies(code: string) {
  const [species, setSpecies] = useState<Species | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<SpeciesErrorCode | null>(null);

  useEffect(() => {
    let active = true;
    getSpecies(code)
      .then((data) => {
        if (active) setSpecies(data);
      })
      .catch((e: unknown) => {
        if (active) setError(speciesErrorCode(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  return { species, setSpecies, loading, error };
}
