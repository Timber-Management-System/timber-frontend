'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  confirmTripArrival,
  listTrips,
  logCheckpointPass,
  submitReconciliation,
  toggleLogScan,
} from '../api/reconciliation.api';
import { computeTripMetrics } from '../schemas/reconciliation.schema';
import type {
  ConfirmArrivalInput,
  LogCheckpointInput,
  ReconciliationKpis,
  StatusFilterTab,
  SubmitReconciliationInput,
  TransportTrip,
  TripFilters,
} from '../types/reconciliation.types';

const DEFAULT_FILTERS: TripFilters = {
  search: '',
  statusTab: 'ALL',
  route: '',
  dateRange: 'ALL',
};

function isTodayColombo(iso?: string): boolean {
  if (!iso) return false;
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' });
  return fmt.format(new Date(iso)) === fmt.format(new Date());
}

function isWithinDays(iso: string, days: number): boolean {
  const cutoff = Date.now() - days * 86_400_000;
  return new Date(iso).getTime() >= cutoff;
}

export function useReconciliation() {
  const [trips, setTrips] = useState<TransportTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [filters, setFilters] = useState<TripFilters>(DEFAULT_FILTERS);
  const [selectedTripId, setSelectedTripId] = useState<string>('trp-014');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    listTrips()
      .then((list) => {
        if (!active) return;
        setTrips(list);
        setError(null);
        setSelectedTripId((prev) => (list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? '')));
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  const replaceTrip = useCallback((updated: TransportTrip) => {
    setTrips((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setSelectedTripId(updated.id);
  }, []);

  const passCheckpoint = useCallback(
    async (input: LogCheckpointInput) => {
      const updated = await logCheckpointPass(input);
      replaceTrip(updated);
      return updated;
    },
    [replaceTrip],
  );

  const confirmArrival = useCallback(
    async (input: ConfirmArrivalInput) => {
      const updated = await confirmTripArrival(input);
      replaceTrip(updated);
      return updated;
    },
    [replaceTrip],
  );

  const toggleScan = useCallback(
    async (tripId: string, logId: string, received?: boolean, scannerName?: string) => {
      const updated = await toggleLogScan(tripId, logId, received, scannerName);
      replaceTrip(updated);
      return updated;
    },
    [replaceTrip],
  );

  const submitReconcile = useCallback(
    async (input: SubmitReconciliationInput) => {
      const updated = await submitReconciliation(input);
      replaceTrip(updated);
      return updated;
    },
    [replaceTrip],
  );

  const routes = useMemo(() => {
    return Array.from(new Set(trips.map((t) => t.routeLabel))).sort();
  }, [trips]);

  const tabCounts = useMemo<Record<StatusFilterTab, number>>(() => {
    const counts: Record<StatusFilterTab, number> = {
      ALL: trips.length,
      IN_TRANSIT: 0,
      ARRIVED_PENDING: 0,
      DISCREPANCY_FLAGGED: 0,
      RECONCILED_MATCHED: 0,
    };
    for (const trip of trips) {
      counts[trip.status] += 1;
    }
    return counts;
  }, [trips]);

  const kpis = useMemo<ReconciliationKpis>(() => {
    const activeInTransit = trips.filter((t) => t.status === 'IN_TRANSIT').length;
    const arrivedToday = trips.filter((t) => isTodayColombo(t.arrivedAt)).length;
    const discrepancyAlerts = trips.filter((t) => {
      if (t.status === 'DISCREPANCY_FLAGGED') return true;
      if (t.status === 'ARRIVED_PENDING') {
        return computeTripMetrics(t.logs).missingCount > 0;
      }
      return false;
    }).length;
    const matchedReconciliations = trips.filter((t) => t.status === 'RECONCILED_MATCHED').length;
    const arrivedOrClosed = trips.filter((t) => t.status !== 'IN_TRANSIT');
    const onTimeCount = arrivedOrClosed.filter((t) => t.onTime).length;
    const onTimeRatePct = arrivedOrClosed.length > 0 ? Math.round((onTimeCount / arrivedOrClosed.length) * 100) : 100;

    return {
      totalTrips: trips.length,
      activeInTransit,
      arrivedToday,
      discrepancyAlerts,
      matchedReconciliations,
      onTimeRatePct,
    };
  }, [trips]);

  const filteredTrips = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return trips.filter((trip) => {
      if (filters.statusTab !== 'ALL' && trip.status !== filters.statusTab) {
        return false;
      }
      if (filters.route && trip.routeLabel !== filters.route) {
        return false;
      }
      if (filters.dateRange === 'TODAY') {
        if (!isTodayColombo(trip.departedAt) && !isTodayColombo(trip.arrivedAt)) {
          return false;
        }
      } else if (filters.dateRange === 'LAST_7_DAYS') {
        if (!isWithinDays(trip.departedAt, 7)) {
          return false;
        }
      }
      if (q) {
        const hay = [
          trip.tripCode,
          trip.vehicleNo,
          trip.driverName,
          trip.permitRef,
          trip.originSite,
          trip.destinationMill,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, filters]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? trips[0] ?? null,
    [trips, selectedTripId],
  );

  return {
    trips,
    filteredTrips,
    selectedTrip,
    selectedTripId,
    setSelectedTripId,
    loading,
    error,
    filters,
    setFilters,
    routes,
    tabCounts,
    kpis,
    reload,
    passCheckpoint,
    confirmArrival,
    toggleScan,
    submitReconcile,
  };
}
