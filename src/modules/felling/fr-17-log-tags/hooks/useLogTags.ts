'use client';

/** FR-17 · loads the log tags, with loading and error states. Call reload() after a save. */
import { useCallback, useEffect, useState } from 'react';

import { listLogTags } from '../api/log-tags.api';
import type { LogTag } from '../types/log-tags.types';

export function useLogTags() {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ items: LogTag[]; error: unknown } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listLogTags()
      .then((items) => {
        if (!cancelled) setState({ items, error: null });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ items: [], error });
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items: state?.items ?? [], loading: state === null, error: state?.error ?? null, reload };
}
