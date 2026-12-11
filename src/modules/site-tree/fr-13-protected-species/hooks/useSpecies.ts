'use client';

import { useCallback, useEffect, useState } from 'react';

import { listSpeciesWithCounts } from '../api/species';
import type { ProtectedSpecies } from '../types/species';

/** The FR-13 list with live tree counts. `reload()` after a change. */
export function useSpecies() {
  const [species, setSpecies] = useState<ProtectedSpecies[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    try {
      setSpecies(await listSpeciesWithCounts());
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listSpeciesWithCounts()
      .then((data) => active && setSpecies(data))
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { species, loading, error, reload };
}
