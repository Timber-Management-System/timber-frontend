'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchTripsData } from '../api/trips.api';
import type { Trip } from '../types/trip.types';

/** Loads the trips list (screen S-05.1). */
export function useTripManagement() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchTripsData()
      .then((res) => {
        if (!active) return;
        setTrips(res.trips);
        setError(null);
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

  return { trips, loading, error, reload };
}
