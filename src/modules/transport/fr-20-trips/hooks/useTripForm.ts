'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchTripFormOptions, saveTrip } from '../api/trips.api';
import type { Trip, TripFormInput, TripFormOptions } from '../types/trip.types';

/** Loads the options for the Create trip page (screen S-05.2) and saves the trip. */
export function useTripForm() {
  const [options, setOptions] = useState<TripFormOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    fetchTripFormOptions()
      .then((res) => {
        if (!active) return;
        setOptions(res);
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
  }, []);

  const submit = useCallback((input: TripFormInput, dispatch: boolean): Promise<Trip> => saveTrip(input, dispatch), []);

  return { options, loading, error, submit };
}
