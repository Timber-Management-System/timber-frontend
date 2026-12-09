'use client';

import { useCallback, useEffect, useState } from 'react';

import type { SalesLedger } from '@/shared/types/sales-ledger';

import { loadSalesReport } from '../api/salesReportApi';

/** Loads the ledger once; `enabled` false skips loading for roles that may not see it. */
export function useSalesReport(enabled = true) {
  const [ledger, setLedger] = useState<SalesLedger | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    loadSalesReport()
      .then((d) => {
        if (cancelled) return;
        setLedger(d);
        setError(false);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ledger, error, retry };
}
