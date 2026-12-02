'use client';

/**
 * FR-11 · loads the surveyed trees for the given filters, with loading and error states.
 * Call reload() after a popup saves, so the table shows the change.
 */
import { useCallback, useEffect, useState } from 'react';

import { listTrees } from '../api/tree-survey.api';
import type { SurveyTree, TreeSurveyFilters } from '../types/tree-survey.types';

interface Result {
  key: string;
  items: SurveyTree[];
  error: unknown;
}

export function useTrees(filters: TreeSurveyFilters) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = `${JSON.stringify(filters)}#${version}`;

  useEffect(() => {
    let cancelled = false;
    listTrees(filters)
      .then((items) => {
        if (!cancelled) setResult({ key, items, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, items: [], error });
      });
    return () => {
      cancelled = true;
    };
  }, [filters, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items: result?.items ?? [], loading: !result, error: result?.error ?? null, reload };
}
