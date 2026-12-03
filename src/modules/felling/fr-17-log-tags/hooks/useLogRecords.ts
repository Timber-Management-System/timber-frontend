'use client';

import { useEffect, useState } from 'react';

import { listLogRecords } from '../api/log-tags.api';
import type { LogRecord } from '../types/log-tags.types';

// Load log records and manage loading and error states.
export function useLogRecords() {
  const [items, setItems] = useState<LogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;

    listLogRecords()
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

  return { items, loading, error, setItems };
}