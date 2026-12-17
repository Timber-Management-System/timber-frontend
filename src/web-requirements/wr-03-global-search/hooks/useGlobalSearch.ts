'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { canOpenPath } from '@/shared/lib/auth/permissions';
import { useSession } from '@/shared/lib/auth/SessionProvider';

import { loadSearchIndex } from '../api/search.api';
import type { SearchIndex } from '../types/search.types';
import { addRecent, countByGroup, findMatches } from '../utils/match';

const RECENT_KEY = 'tt-recent-searches';

const RECENT_EVENT = 'tt:recent-searches';

function readRaw(): string {
  try {
    return window.localStorage.getItem(RECENT_KEY) ?? '[]';
  } catch {
    return '[]';
  }
}

function parseRecent(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function writeRecent(next: string[] | null): void {
  try {
    if (next) window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(RECENT_KEY);
  } catch {
    // Private mode: recent searches are a convenience only.
  }
  window.dispatchEvent(new Event(RECENT_EVENT));
}

function subscribeRecent(onChange: () => void): () => void {
  window.addEventListener(RECENT_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(RECENT_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Loads what the user may search once, then matches it as the query changes. */
export function useGlobalSearch(query: string) {
  const { user } = useSession();
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    let ignore = false;
    loadSearchIndex()
      .then((value) => {
        if (!ignore) setIndex(value);
      })
      .catch(() => {
        if (!ignore) setLoadError(true);
      });
    return () => {
      ignore = true;
    };
  }, [reloads]);

  // Recent searches live on this device only (WR-03 note on S-13.6).
  const recentRaw = useSyncExternalStore(subscribeRecent, readRaw, () => '[]');
  const recent = useMemo(() => parseRecent(recentRaw), [recentRaw]);
  useEffect(() => {
    if (!query) return;
    const stored = parseRecent(readRaw());
    const next = addRecent(stored, query);
    if (JSON.stringify(next) !== JSON.stringify(stored)) writeRecent(next);
  }, [query]);

  // Results are limited to what the user's role may read: the same rule as the menu.
  const visible = useMemo(
    () => (index?.results ?? []).filter((result) => canOpenPath(user?.permissions, result.href)),
    [index, user?.permissions],
  );
  const matches = useMemo(() => findMatches(visible, query), [visible, query]);
  const counts = useMemo(() => countByGroup(matches), [matches]);

  const retry = useCallback(() => {
    setIndex(null);
    setLoadError(false);
    setReloads((count) => count + 1);
  }, []);

  const clearRecent = useCallback(() => writeRecent(null), []);

  return {
    isLoading: !index && !loadError,
    loadError,
    failed: index?.failed ?? [],
    matches,
    counts,
    recent,
    clearRecent,
    retry,
  };
}
