'use client';

import { useCallback, useSyncExternalStore } from 'react';

const EVENT = 'tt:urlchange';
/** Marks history steps this hook added, so closing can step back instead of adding another step. */
const MARK = '__ttOpened';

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
 *   setView(null);                // closes it: steps back if we opened it, so Back never re-opens it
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
      const closing = next === null || next === '';
      if (closing) url.searchParams.delete(key);
      else url.searchParams.set(key, next);
      if (url.href === window.location.href) return;
      const state = (window.history.state ?? {}) as Record<string, unknown>;
      // Closing something this hook opened: go back one step, so the list is where Back left it.
      if (closing && !options.replace && state[MARK] === key) {
        window.history.back();
        return;
      }
      const target = `${url.pathname}${url.search}${url.hash}`;
      if (options.replace || closing) window.history.replaceState({ ...state, [MARK]: undefined }, '', target);
      else window.history.pushState({ [MARK]: key }, '', target);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );

  return [value, setValue];
}
