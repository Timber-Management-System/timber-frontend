'use client';

import { useCallback, useSyncExternalStore } from 'react';

const EVENT = 'tt:urlchange';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/**
 * A value kept in the page address (?view=LIC-001, ?tab=history), so the browser Back button
 * steps back through what the user opened (record → list) instead of leaving the module, and a
 * link to the address opens the same view.
 *
 *   const [view, setView] = useUrlParam('view');
 *   setView(licence.id);          // opens the record, adds a history step
 *   setView(null);                // back to the list
 *   setTab('history', { replace: true }); // switch without a history step (e.g. tabs)
 */
export function useUrlParam(
  key: string,
): [string | null, (value: string | null, options?: { replace?: boolean }) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(key),
    () => null,
  );

  const setValue = useCallback(
    (next: string | null, options: { replace?: boolean } = {}) => {
      const url = new URL(window.location.href);
      if (next === null || next === '') url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      if (url.href === window.location.href) return;
      const target = `${url.pathname}${url.search}${url.hash}`;
      if (options.replace) window.history.replaceState(null, '', target);
      else window.history.pushState(null, '', target);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );

  return [value, setValue];
}
