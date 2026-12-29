'use client';

/** Loading, the open popup and the messages that every master data list shares. */
import { useCallback, useEffect, useState } from 'react';

export function useMasterList<T, P>(load: () => Promise<T[]>, canRead: boolean) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState(false);
  const [popup, setPopup] = useState<P | null>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');

  const reload = useCallback(
    () =>
      load()
        .then((rows) => {
          setItems(rows);
          setError(false);
        })
        .catch(() => setError(true)),
    [load],
  );
  useEffect(() => {
    if (canRead) void reload();
  }, [canRead, reload]);

  const open = (next: P) => {
    setMessage('');
    setFailure('');
    setPopup(next);
  };
  const close = () => setPopup(null);
  return { items, rows: items ?? [], error, popup, open, close, message, setMessage, failure, setFailure, reload };
}
