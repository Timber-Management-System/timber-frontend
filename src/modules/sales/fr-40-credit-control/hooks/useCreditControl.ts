'use client';

import { useCallback, useEffect, useState } from 'react';

import { loadCreditControl, type CreditControlData } from '../api/credit-control.api';

/** Loads the customer ledger and the credit activity log. Call `reload()` after any change. */
export function useCreditControl() {
  const [data, setData] = useState<CreditControlData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCreditControl()
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading: !data && !error, error, reload };
}
