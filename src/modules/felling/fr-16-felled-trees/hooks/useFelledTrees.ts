'use client';

/** FR-16 · loads the felled tree records, with loading and error states. Call reload() after a save. */
import { useCallback, useEffect, useState } from 'react';

import { listFelledTrees } from '../api/felled-trees.api';
import type { FelledTree } from '../types/felled-trees.types';

export function useFelledTrees() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ items: FelledTree[]; error: unknown } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listFelledTrees()
      .then((items) => {
        if (!cancelled) setState({ items, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ items: [], error });
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items: state?.items ?? [], loading: state === null, error: state?.error ?? null, reload };
}
