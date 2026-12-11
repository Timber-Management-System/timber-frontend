'use client';

import { useCallback, useEffect, useState } from 'react';

import type { SalesLedger } from '@/shared/types/sales-ledger';

import { loadReturns } from '../api/returns.api';

/** Loads the customer ledger (cases, invoices, credit notes). Call `reload()` after any change. */
export function useReturns() {
  const [data, setData] = useState<SalesLedger | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadReturns()
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading: !data && !error, error, reload };
}
