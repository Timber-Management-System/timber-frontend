'use client';

import { useCallback, useEffect, useState } from 'react';

import { loadInvoicing, type InvoicingData } from '../api/invoicing.api';

/**
 * Loads the customer ledger. A payment changes several invoices' balances at once, so after any
 * save the page calls `reload()` instead of patching rows by hand.
 */
export function useInvoicing() {
  const [data, setData] = useState<InvoicingData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadInvoicing()
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading: !data && !error, error, reload };
}
