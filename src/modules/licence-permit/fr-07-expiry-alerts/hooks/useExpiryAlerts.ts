'use client';

import { useCallback, useEffect, useState } from 'react';

import { acknowledgeExpiryAlert, loadExpiryOverview } from '../api/expiry.api';
import type { ExpiringDocument, ExpiryAlert } from '../types/expiry.types';

/**
 * Loads documents and alerts from the API. Acknowledging saves on the server first and only then
 * updates the screen, so what you see is never ahead of what is stored. A failed load or save
 * keeps the previous data on screen.
 */
export function useExpiryAlerts(userName: string) {
  const [documents, setDocuments] = useState<ExpiringDocument[]>([]);
  const [alerts, setAlerts] = useState<ExpiryAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadExpiryOverview()
      .then((state) => {
        if (cancelled) return;
        setDocuments(state.documents);
        setAlerts(state.alerts);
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

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  const acknowledge = useCallback(
    async (id: string) => {
      const saved = await acknowledgeExpiryAlert(id, userName);
      setAlerts((list) => list.map((a) => (a.id === saved.id ? saved : a)));
      return saved;
    },
    [userName],
  );

  return { documents, alerts, loading, error, refresh, acknowledge };
}
