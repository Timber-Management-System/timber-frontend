'use client';

/** FR-15 · loads the work orders, with loading and error states. Call reload() after a save. */
import { useCallback, useEffect, useState } from 'react';

import { listWorkOrders } from '../api/work-orders.api';
import type { FellingWorkOrder } from '../types/work-orders.types';

export function useWorkOrders() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ version: number; items: FellingWorkOrder[]; error: unknown } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listWorkOrders()
      .then((items) => {
        if (!cancelled) setState({ version, items, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ version, items: [], error });
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items: state?.items ?? [], loading: state === null, error: state?.error ?? null, reload };
}
