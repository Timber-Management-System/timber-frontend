'use client';

import { useCallback, useEffect, useState } from 'react';

import { listFellingPermits } from '../api/felling-permit.api';
import type { FellingPermit } from '../types/felling-permit.types';

/** Loads the permit register; `replace` puts a saved permit into the list without reloading. */
export function useFellingPermits() {
  const [permits, setPermits] = useState<FellingPermit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    listFellingPermits()
      .then((data) => !cancelled && setPermits(data))
      .catch((err: unknown) => !cancelled && setError(err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const replace = useCallback((permit: FellingPermit) => {
    setPermits((list) =>
      list.some((p) => p.id === permit.id) ? list.map((p) => (p.id === permit.id ? permit : p)) : [permit, ...list],
    );
  }, []);

  return { permits, loading, error, replace };
}
