'use client';

import { useCallback, useEffect, useState } from 'react';

import { listTransportPermits } from '../api/transport-permit.api';
import type { TransportPermit } from '../types/transport-permit.types';

export function useTransportPermits() {
  const [items, setItems] = useState<TransportPermit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    listTransportPermits()
      .then((data) => {
        if (!cancelled) setItems(data);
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
  }, []);

  const replace = useCallback((permit: TransportPermit) => {
    setItems((list) =>
      list.some((i) => i.id === permit.id)
        ? list.map((i) => (i.id === permit.id ? permit : i))
        : [permit, ...list],
    );
  }, []);

  return { items, loading, error, replace };
}
