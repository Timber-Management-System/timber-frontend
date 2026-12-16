'use client';

import { useCallback, useEffect, useState } from 'react';

import { getTransportFormOptions, listTransportPermits } from '../api/transport-permit.api';
import type { TransportFormOptions, TransportPermit } from '../types/transport-permit.types';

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
      list.some((i) => i.id === permit.id) ? list.map((i) => (i.id === permit.id ? permit : i)) : [permit, ...list],
    );
  }, []);

  return { items, loading, error, replace };
}

const NO_OPTIONS: TransportFormOptions = { parentPermits: [], logs: [] };

/** Parent felling permits and available logs. Reload after a save, because logs on a permit are no longer free. */
export function useTransportFormOptions() {
  const [options, setOptions] = useState<TransportFormOptions>(NO_OPTIONS);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getTransportFormOptions()
      .then((data) => {
        if (!cancelled) setOptions(data);
      })
      .catch(() => {
        if (!cancelled) setOptions(NO_OPTIONS);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { options, reload };
}
