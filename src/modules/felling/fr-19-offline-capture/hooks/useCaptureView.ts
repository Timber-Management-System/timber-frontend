'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import type { EntryKind } from '../types/offline-capture.types';

export type CaptureView = 'capture' | 'queue' | 'review';

const VIEWS: CaptureView[] = ['capture', 'queue', 'review'];
const KIND_PARAM: Record<EntryKind, string> = { TREE_SURVEY: 'survey', FELLING_LOG: 'felling', LOG_TAG: 'tag' };

function kindFrom(param: string | null): EntryKind {
  const found = (Object.keys(KIND_PARAM) as EntryKind[]).find((k) => KIND_PARAM[k] === param);
  return found ?? 'TREE_SURVEY';
}

/**
 * The three FR-19 screens share one route (/felling/offline-capture?view=queue). Switching screens uses
 * the browser history directly (no server request), so moving between them keeps working offline.
 */
export function useCaptureView() {
  const pathname = usePathname();
  const params = useSearchParams();
  const viewParam = params.get('view') as CaptureView | null;
  const view: CaptureView = viewParam && VIEWS.includes(viewParam) ? viewParam : 'capture';
  const kind = kindFrom(params.get('type'));

  const hrefFor = useCallback(
    (next: CaptureView, nextKind?: EntryKind) => {
      const query = new URLSearchParams();
      if (next !== 'capture') query.set('view', next);
      if (next === 'capture' && nextKind && nextKind !== 'TREE_SURVEY') query.set('type', KIND_PARAM[nextKind]);
      const text = query.toString();
      return text ? `${pathname}?${text}` : pathname;
    },
    [pathname],
  );

  const go = useCallback(
    (next: CaptureView, nextKind?: EntryKind) => {
      window.history.pushState(null, '', hrefFor(next, nextKind));
      window.scrollTo({ top: 0 });
    },
    [hrefFor],
  );

  return { view, kind, go, hrefFor };
}
