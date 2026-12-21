'use client';

import { useEffect, useState } from 'react';
import { fetchStockItemDetail, type StockItemDetailData } from '../api/inventoryReportApi';

export type StockItemDetailState = 'loading' | 'ready' | 'not_found' | 'error';

export function useStockItemDetail(itemId: string) {
  const [detail, setDetail] = useState<StockItemDetailData | null>(null);
  const [viewState, setViewState] = useState<StockItemDetailState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    async function load() {
      try {
        const result = await fetchStockItemDetail(itemId);
        if (isCancelled) return;
        if (!result) {
          setDetail(null);
          setViewState('not_found');
        } else {
          setDetail(result);
          setViewState('ready');
        }
      } catch (err: unknown) {
        if (isCancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not load this stock item from the server.'
        );
        setViewState('error');
      }
    }

    load();

    return () => {
      isCancelled = true;
    };
  }, [itemId, retryCount]);

  const retry = () => {
    setViewState('loading');
    setErrorMessage(null);
    setRetryCount((count) => count + 1);
  };

  return { detail, viewState, errorMessage, retry };
}
