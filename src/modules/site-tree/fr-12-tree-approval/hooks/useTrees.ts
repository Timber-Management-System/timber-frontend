'use client';

import { useEffect, useState } from 'react';

import { approveTree, getTrees, rejectTree } from '../api/trees';
import type { Tree, TreeFilters } from '../types/tree';

export function useTrees(filters: TreeFilters) {
  const [trees, setTrees] = useState<Tree[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getTrees(filters).then((data) => {
      if (active) {
        setTrees(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [filters]);

  async function refresh() {
    setTrees(await getTrees(filters));
  }

  /** Returns true when the change was saved. */
  async function approve(id: number): Promise<boolean> {
    try {
      setError(null);
      await approveTree(id);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'common.saveError');
      return false;
    }
  }

  async function reject(id: number, reason: string): Promise<boolean> {
    try {
      setError(null);
      await rejectTree(id, reason);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'common.saveError');
      return false;
    }
  }

  return { trees, loading, error, approve, reject };
}