'use client';

/**
 * FR-10 · loads the site/lot list for the given filters, with loading and error states.
 * Call reload() after a popup saves, so the table shows the change.
 */
import { useCallback, useEffect, useState } from 'react';

import { listSiteLots } from '../api/site-lot.api';
import type { SiteLot, SiteLotFilters } from '../types/site-lot.types';

interface Result {
  key: string;
  items: SiteLot[];
  error: unknown;
}

export function useSiteLots(filters: SiteLotFilters) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const key = `${JSON.stringify(filters)}#${version}`;

  useEffect(() => {
    let cancelled = false;
    listSiteLots(filters)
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
  // Keep showing the last rows while a reload is on its way, so the table doesn't flash.
  const loading = result?.key !== key;
  return { items: result?.items ?? [], loading: loading && !result, error: result?.error ?? null, reload };
}
