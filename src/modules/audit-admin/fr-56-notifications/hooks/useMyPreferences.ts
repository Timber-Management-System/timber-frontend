'use client';

import { useEffect, useState } from 'react';

import { getMyPreferences } from '../api/notifications.api';
import type { NotificationPreferences } from '../types/notification.types';

export function useMyPreferences() {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    getMyPreferences()
      .then((data) => {
        if (!cancelled) setPrefs(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { prefs, error };
}
