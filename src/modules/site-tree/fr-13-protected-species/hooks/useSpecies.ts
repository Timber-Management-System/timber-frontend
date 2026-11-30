'use client';

import { useCallback, useEffect, useState } from 'react';

import { addSpecies, getSpecies, setSpeciesActive, SpeciesError, type SpeciesErrorCode } from '../api/species';
import type { ProtectedSpecies } from '../types/species';

export function useSpecies() {
  const [species, setSpecies] = useState<ProtectedSpecies[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getSpecies()
      .then((data) => {
        if (active) setSpecies([...data]);
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setSpecies([...(await getSpecies())]);
  }, []);

  /** Resolves to null on success, or the reason it was refused. */
  const add = useCallback(
    async (name: string, reason: string): Promise<SpeciesErrorCode | 'FAILED' | null> => {
      try {
        await addSpecies(name, reason);
        await refresh();
        return null;
      } catch (e) {
        return e instanceof SpeciesError ? e.code : 'FAILED';
      }
    },
    [refresh],
  );

  /** Throws when refused, so the reason popup stays open. */
  const setActive = useCallback(
    async (id: number, active: boolean, reason = '') => {
      await setSpeciesActive(id, active, reason);
      await refresh();
    },
    [refresh],
  );

  return { species, loading, loadFailed, add, setActive };
}
