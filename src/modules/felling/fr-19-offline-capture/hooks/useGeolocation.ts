'use client';

import { useCallback, useEffect, useState } from 'react';

import type { GpsFix } from '../types/offline-capture.types';

export type GpsStatus = 'locating' | 'ready' | 'denied' | 'unavailable';

/**
 * The device GPS (works offline: it does not need a connection). Takes a fix when the form opens;
 * `recapture()` takes a new one ("Recapture" button).
 */
export function useGeolocation() {
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [status, setStatus] = useState<GpsStatus>('locating');

  /** Asks the device for a position; the state changes only in the callbacks. */
  const request = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      queueMicrotask(() => setStatus('unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFix({
          lat: Math.round(position.coords.latitude * 1e6) / 1e6,
          lng: Math.round(position.coords.longitude * 1e6) / 1e6,
          accuracyM: Math.round(position.coords.accuracy),
          capturedAt: new Date(position.timestamp).toISOString(),
        });
        setStatus('ready');
      },
      (error) => setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  }, []);

  const recapture = useCallback(() => {
    setStatus('locating');
    request();
  }, [request]);

  useEffect(() => {
    request();
  }, [request]);

  return { fix, status, recapture };
}
