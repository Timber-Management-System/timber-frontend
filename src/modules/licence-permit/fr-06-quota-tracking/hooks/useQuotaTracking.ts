'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { listFellingEntries, listQuotaPermits } from '../api/quota.api';
import type { FellingEntry, QuotaPermit } from '../types/quota.types';

/**
 * Loads the permits, then the felling entries of the selected permit. Everything shown comes from
 * the API; after a save, `refresh()` re-reads both so the quota on screen is the server's number.
 * If a refresh fails the previous data stays on screen and `error` is set (nothing is cleared).
 */
export function useQuotaTracking(chosenPermitId: string | null) {
  const [permits, setPermits] = useState<QuotaPermit[]>([]);
  const [entries, setEntries] = useState<FellingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [tick, setTick] = useState(0);

  /** The permit the user picked, else the first active one, else the first one. */
  const selectedPermitId = useMemo(
    () => chosenPermitId ?? permits.find((p) => p.status === 'ACTIVE')?.id ?? permits[0]?.id ?? '',
    [chosenPermitId, permits],
  );

  useEffect(() => {
    let cancelled = false;
    listQuotaPermits()
      .then((data) => {
        if (cancelled) return;
        setPermits(data);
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
  }, [tick]);

  useEffect(() => {
    if (!selectedPermitId) return;
    let cancelled = false;
    listFellingEntries(selectedPermitId)
      .then((data) => {
        if (cancelled) return;
        setEntries(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPermitId, tick]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  return { permits, entries, selectedPermitId, loading, error, refresh };
}
