'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import {
  approveReconciliation,
  fetchStockTakeRecords,
  INITIAL_RECORDS,
  rejectReconciliation,
} from '../api/stockTake.api';
import type { ReconciliationPayload, StockTakeRecord } from '../types/stockTake.types';

export function useStockTakeAlerts(sessionIds: string[] = []) {
  const [allRecords, setAllRecords] = useState<StockTakeRecord[]>(USE_MOCK_API ? INITIAL_RECORDS : []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [activeTab, setActiveTab] = useState<'ALERTS' | 'STOCK_TAKE'>('ALERTS');
  // 'ALL' loads every session; a specific id loads that session only.
  const [sessionFilter, setSessionFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [speciesFilter, setSpeciesFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const sessionIdsKey = sessionIds.join(',');

  useEffect(() => {
    let cancelled = false;

    const fetchRecords = async () => {
      try {
        let data: StockTakeRecord[];
        if (sessionFilter === 'ALL' && !USE_MOCK_API) {
          if (sessionIds.length === 0) {
            data = await fetchStockTakeRecords('');
          } else {
            const results = await Promise.all(
              sessionIds.map((id) => fetchStockTakeRecords(id))
            );
            data = results.flat();
          }
        } else {
          data = await fetchStockTakeRecords(sessionFilter === 'ALL' ? '' : sessionFilter);
        }

        if (!cancelled) {
          setAllRecords(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchRecords();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionFilter, sessionIdsKey, reloadToken]);

  const changeSessionFilter = useCallback((session: string) => {
    setSessionFilter(session);
    setLoading(true);
    setError(null);
  }, []);

  const refreshRecords = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  }, []);

  const records = useMemo(() => {
    return allRecords.filter((row) => {
      if (locationFilter !== 'ALL' && row.location !== locationFilter) return false;
      if (
        speciesFilter !== 'ALL' &&
        !row.speciesAndSize.toLowerCase().includes(speciesFilter.toLowerCase())
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      return true;
    });
  }, [allRecords, locationFilter, speciesFilter, statusFilter]);

  const resetFilters = () => {
    setLocationFilter('ALL');
    setSpeciesFilter('ALL');
    setStatusFilter('ALL');
  };

  const replaceRecord = (updated: StockTakeRecord) => {
    setAllRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleApprove = async (record: StockTakeRecord, payload: ReconciliationPayload) => {
    const updated = await approveReconciliation(record, payload);
    replaceRecord(updated);
    return updated;
  };

  const handleReject = async (record: StockTakeRecord, reason: string) => {
    const updated = await rejectReconciliation(record, reason);
    replaceRecord(updated);
    return updated;
  };

  const updateThreshold = (itemCode: string, nextMin: number) => {
    setAllRecords((prev) =>
      prev.map((row) => {
        if (row.itemCode !== itemCode) return row;
        const isLow = row.physicalVolumeM3 < nextMin;
        return {
          ...row,
          minThresholdM3: nextMin,
          status:
            row.status === 'VARIANCE' || row.status === 'PENDING_APPROVAL'
              ? row.status
              : isLow
                ? 'LOW_STOCK'
                : 'MATCHED',
        };
      })
    );
  };

  return {
    records,
    allRecords,
    loading,
    error,
    activeTab,
    setActiveTab,
    sessionFilter,
    setSessionFilter: changeSessionFilter,
    locationFilter,
    setLocationFilter,
    speciesFilter,
    setSpeciesFilter,
    statusFilter,
    setStatusFilter,
    resetFilters,
    refreshRecords,
    handleApprove,
    handleReject,
    updateThreshold,
  };
}