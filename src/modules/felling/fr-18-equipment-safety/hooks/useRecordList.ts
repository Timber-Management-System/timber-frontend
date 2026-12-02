'use client';

/**
 * Loads one FR-18 record list plus the work order options, with loading and error states.
 * No data-fetching library is chosen yet (docs/decisions/), so this is a small hook like the module template.
 *
 *   upsert(record)   put a record returned by the API into the list (new → top, existing → replaced)
 *   refresh()        re-fetch quietly after a save, so the table updates in place without a loading flash
 *   reload()         re-fetch with the loading state (the "Try again" button)
 */
import { useCallback, useEffect, useState } from 'react';

import { listWorkOrderOptions } from '../api/work-orders.api';
import type { WorkOrderOption } from '../types/workflow.types';

export function useRecordList<T extends { id: string }>(load: () => Promise<T[]>) {
  const [records, setRecords] = useState<T[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([load(), listWorkOrderOptions()])
      .then(([items, options]) => {
        if (cancelled) return;
        setRecords(items);
        setWorkOrders(options);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load, reloadKey]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  const upsert = useCallback((record: T) => {
    setRecords((current) =>
      current.some((r) => r.id === record.id)
        ? current.map((r) => (r.id === record.id ? record : r))
        : [record, ...current],
    );
    return record;
  }, []);

  /** A failed refresh is ignored: the saved record is already in the list from upsert(). */
  const refresh = useCallback(async () => {
    try {
      setRecords(await load());
    } catch {
      // keep the current list
    }
  }, [load]);

  /** Run a save, put the result in the list, then refresh the table. */
  const saveAndRefresh = useCallback(
    async (save: Promise<T>) => {
      const record = upsert(await save);
      await refresh();
      return record;
    },
    [refresh, upsert],
  );

  return { records, workOrders, loading, error, reload, upsert, saveAndRefresh };
}
