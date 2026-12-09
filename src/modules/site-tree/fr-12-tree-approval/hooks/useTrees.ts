'use client';

import { useCallback, useEffect, useState } from 'react';

import { getTrees } from '../api/trees';
import type { Tree } from '../types/tree';

/** The FR-12 queue. `reload()` after a decision. */
export function useTrees() {
  const [trees, setTrees] = useState<Tree[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(async () => {
    try {
      setTrees(await getTrees());
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getTrees()
      .then((data) => active && setTrees(data))
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { trees, loading, error, reload };
}
