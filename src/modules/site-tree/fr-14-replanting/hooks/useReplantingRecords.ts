'use client';

import { useCallback, useEffect, useState } from 'react';

import { felledPerLot, listReplantingRecords } from '../api/replanting.api';
import type { ReplantingRecord } from '../types/replanting.types';

/** The FR-14 records and the FR-16 felled count per lot. `reload()` after a change. */
export function useReplantingRecords() {
  const [items, setItems] = useState<ReplantingRecord[]>([]);
  const [felled, setFelled] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => Promise.all([listReplantingRecords(), felledPerLot()]), []);

  const reload = useCallback(async () => {
    try {
      const [records, perLot] = await load();
      setItems(records);
      setFelled(perLot);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    let active = true;
    load()
      .then(([records, perLot]) => {
        if (!active) return;
        setItems(records);
        setFelled(perLot);
      })
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load]);

  return { items, felled, loading, error, reload };
}
