'use client';

import { useCallback, useEffect, useState } from 'react';

import { ApprovalError, approveTree, getTrees, rejectTree, type ApprovalErrorCode } from '../api/trees';
import type { Tree } from '../types/tree';

export function useTrees() {
  const [trees, setTrees] = useState<Tree[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getTrees()
      .then((data) => {
        if (active) setTrees([...data]);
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
    setTrees([...(await getTrees())]);
  }, []);

  /** Resolves to null on success, or the reason it was refused. */
  const approve = useCallback(
    async (id: number): Promise<ApprovalErrorCode | 'FAILED' | null> => {
      try {
        await approveTree(id);
        await refresh();
        return null;
      } catch (e) {
        return e instanceof ApprovalError ? e.code : 'FAILED';
      }
    },
    [refresh],
  );

  /** Throws when refused, so the reason popup stays open (ConfirmDialog shows the error). */
  const reject = useCallback(
    async (id: number, reason: string) => {
      await rejectTree(id, reason);
      await refresh();
    },
    [refresh],
  );

  return { trees, loading, loadFailed, approve, reject };
}
