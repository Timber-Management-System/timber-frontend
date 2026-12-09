'use client';

/** Small pieces shared by the FR-19 screens. */
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';

import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useT, type Translator } from '@/web-requirements/wr-08-multi-language';

import { useCaptureView, type CaptureView } from '../hooks/useCaptureView';
import type { CaptureSpecies, EntryKind, EntryStatus, OfflineEntry } from '../types/offline-capture.types';

export const STATUS_TONE: Record<EntryStatus, BadgeTone> = {
  PENDING: 'neutral',
  FAILED: 'crit',
  CONFLICT: 'warn',
  QUOTA_HOLD: 'warn',
  SYNCED: 'ok',
};

export function StatusBadge({ status }: { status: EntryStatus }) {
  const t = useT();
  return <Badge tone={STATUS_TONE[status]}>{t(`offlineCapture.status.${status}`)}</Badge>;
}

/** "Tree survey TMP-0007" */
export function entryTitle(t: Translator, entry: { kind: EntryKind; recordId: string }): string {
  return `${t(`offlineCapture.kinds.${entry.kind}`)} ${entry.recordId}`;
}

/** "12/11/2026 10:42" in Colombo time. */
export function formatDateTime(iso: string, locale: string): string {
  return `${formatDate(iso, locale)} ${formatTime(iso, locale)}`;
}

export function speciesName(species: CaptureSpecies | undefined, code: string, locale: string): string {
  if (!species) return code;
  const local = locale === 'si' ? species.names.si : locale === 'ta' ? species.names.ta : '';
  return local || species.names.en;
}

/** "7.290600 N, 80.633700 E" */
export function formatLatLng(lat: number, lng: number): { lat: string; lng: string } {
  return {
    lat: `${Math.abs(lat).toFixed(4)} ${lat >= 0 ? 'N' : 'S'}`,
    lng: `${Math.abs(lng).toFixed(4)} ${lng >= 0 ? 'E' : 'W'}`,
  };
}

/**
 * A link to another FR-19 screen. A normal click switches the screen without a server request
 * (so it works offline); Ctrl/⌘-click still opens a new tab.
 */
export function ViewLink({
  view,
  kind,
  children,
  onClick: onClickExtra,
  ...rest
}: { view: CaptureView; kind?: EntryKind; children: ReactNode } & Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href'
>) {
  const { go, hrefFor } = useCaptureView();
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClickExtra?.(event);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    go(view, kind);
  };
  return (
    <a {...rest} href={hrefFor(view, kind)} onClick={onClick}>
      {children}
    </a>
  );
}

/** Sort helper: newest first. */
export const newestFirst = (a: OfflineEntry, b: OfflineEntry) => b.savedAt.localeCompare(a.savedAt);
