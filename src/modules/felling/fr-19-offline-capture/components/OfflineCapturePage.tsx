'use client';

/**
 * FR-19 · Offline-capable field capture (wireframes S-03.4, S-04.1, S-04.7, S-04.8).
 *
 *   Capture       tree survey / felling log / log tag forms that save on the device
 *   Pending sync  the device queue: waiting, failed, conflicts, quota holds; Sync now, Discard
 *   Sync review   result of the last sync and the entries that need a decision
 *
 * The three screens share one route and switch without a server request, so they keep working offline.
 * Desktop: section tabs under the page title. Phone: bottom navigation (Survey · Felling · Log tags · Pending).
 */
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useCaptureView, type CaptureView as View } from '../hooks/useCaptureView';
import { inQueue, needsReview, useFieldCapture, useFieldCaptureSync } from '../hooks/useFieldCapture';
import type { EntryKind } from '../types/offline-capture.types';

import { CaptureView } from './CaptureView';
import styles from './FieldCapture.module.css';
import { ViewLink } from './parts';
import { QueueView } from './QueueView';
import { ReviewView } from './ReviewView';

export function OfflineCapturePage() {
  const t = useT();
  useFieldCaptureSync();
  const { view, kind } = useCaptureView();
  const { entries } = useFieldCapture();
  const queued = entries.filter(inQueue).length;
  const review = entries.filter(needsReview).length;

  const sections: Array<{ view: View; label: string }> = [
    { view: 'capture', label: t('offlineCapture.tabs.capture') },
    { view: 'queue', label: `${t('offlineCapture.tabs.queue')} (${queued})` },
    { view: 'review', label: `${t('offlineCapture.tabs.review')} (${review})` },
  ];

  const mobileTabs: Array<{ view: View; kind?: EntryKind; label: string }> = [
    { view: 'capture', kind: 'TREE_SURVEY', label: t('offlineCapture.mobileNav.survey') },
    { view: 'capture', kind: 'FELLING_LOG', label: t('offlineCapture.mobileNav.felling') },
    { view: 'capture', kind: 'LOG_TAG', label: t('offlineCapture.mobileNav.tags') },
    { view: 'queue', label: t('offlineCapture.mobileNav.pending', { count: queued }) },
  ];
  const mobileActive = (tab: { view: View; kind?: EntryKind }) =>
    tab.view === 'capture' ? view === 'capture' && kind === tab.kind : view !== 'capture';

  return (
    <div className={styles.page}>
      <nav className={styles.sectionTabs} aria-label={t('offlineCapture.tabs.label')}>
        {sections.map((s) => (
          <ViewLink
            key={s.view}
            view={s.view}
            className={[styles.sectionTab, s.view === view && styles.sectionTabActive].filter(Boolean).join(' ')}
            aria-current={s.view === view ? 'page' : undefined}
          >
            {s.label}
          </ViewLink>
        ))}
      </nav>

      {view === 'queue' ? <QueueView /> : view === 'review' ? <ReviewView /> : <CaptureView />}

      <nav className={styles.bottomNav} aria-label={t('offlineCapture.mobileNav.label')}>
        {mobileTabs.map((tab) => (
          <ViewLink
            key={tab.label}
            view={tab.view}
            kind={tab.kind}
            className={[styles.bottomTab, mobileActive(tab) && styles.bottomTabActive].filter(Boolean).join(' ')}
            aria-current={mobileActive(tab) ? 'page' : undefined}
          >
            {tab.label}
          </ViewLink>
        ))}
      </nav>
    </div>
  );
}
