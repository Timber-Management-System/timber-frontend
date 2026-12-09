'use client';

/** Loads the signed-in user's notifications for the centre page and keeps them in step with the bell. */
import { useCallback, useEffect, useState } from 'react';

import { useSession } from '@/shared/lib/auth/SessionProvider';

import {
  clearNotifications,
  listNotifications,
  markNotificationsRead,
  NOTIFICATIONS_CHANGED,
} from '../api/notifications.api';
import type { AppNotification } from '../types/notification.types';

export function useNotifications() {
  const role = useSession().user?.role;
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    return listNotifications(role)
      .then((data) => {
        setItems(data);
        setError(null);
      })
      .catch((err: unknown) => setError(err))
      .finally(() => setLoading(false));
  }, [role]);

  useEffect(() => {
    void load();
    // The bell marks things as read too: reload when it does.
    const onChange = () => void load();
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, onChange);
  }, [load]);

  const markRead = useCallback((ids: string[] | 'all') => {
    setItems((list) => list.map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, read: true } : n)));
    void markNotificationsRead(ids).catch(() => undefined);
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    void clearNotifications().catch(() => undefined);
  }, []);

  return { items, loading, error, markRead, clear, reload: load };
}
