'use client';

import { useEffect, useMemo, useState } from 'react';

import { errorText } from '@/shared/hooks/useRecord';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { listStockLines, type StockLineDto } from '@/shared/lib/inventory-stock';

import { stockValuationData, type StockBatch } from '../stockValuationData';

const toBatch = (line: StockLineDto): StockBatch => ({
  id: line.code,
  species: line.species ?? '-',
  location: line.location ?? '-',
  volume: line.onHandM3,
  // 0 until a goods received note has priced the line.
  unitCost: line.unitCost ?? 0,
  receivedDate: new Date(line.createdAt).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }),
  sortDate: line.createdAt.slice(0, 10),
});

/** The batches being valued and their totals: sample data in mock mode, the stock lines otherwise. */
export function useValuation() {
  const [batches, setBatches] = useState<StockBatch[]>(USE_MOCK_API ? stockValuationData : []);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (USE_MOCK_API) return;
    let current = true;
    listStockLines().then(
      (lines) => current && setBatches(lines.filter((line) => line.onHandM3 > 0).map(toBatch)),
      (failure: unknown) => current && setError(errorText(failure)),
    );
    return () => {
      current = false;
    };
  }, []);

  const totals = useMemo(() => {
    const totalStockVolume = batches.reduce((total, batch) => total + batch.volume, 0);
    const totalStockValue = batches.reduce((total, batch) => total + batch.volume * batch.unitCost, 0);
    return {
      totalStockVolume,
      totalStockValue,
      weightedAverageCost: totalStockVolume > 0 ? totalStockValue / totalStockVolume : 0,
    };
  }, [batches]);

  const unpriced = batches.filter((batch) => batch.unitCost <= 0).length;

  return { batches, error, unpriced, ...totals };
}
