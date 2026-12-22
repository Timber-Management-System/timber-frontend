'use client';

import { useEffect, useState } from 'react';
import { fetchStorageLocations, type StorageLocationsData } from '../api/inventoryReportApi';
import type { ViewState } from '../types';

export function useStorageLocations() {
  const [data, setData] = useState<StorageLocationsData | null>(null);
  const [viewState, setViewState] = useState<ViewState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    async function load() {
      try {
        const result = await fetchStorageLocations();
        if (isCancelled) return;
        setData(result);
        setViewState(result.zones.length === 0 ? 'empty' : 'ready');
      } catch (err: unknown) {
        if (isCancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not load storage locations from the server.'
        );
        setViewState('error');
      }
    }

    load();

    return () => {
      isCancelled = true;
    };
  }, [retryCount]);

  const retry = () => {
    setViewState('loading');
    setErrorMessage(null);
    setRetryCount((count) => count + 1);
  };

  return { data, viewState, errorMessage, retry };
}
