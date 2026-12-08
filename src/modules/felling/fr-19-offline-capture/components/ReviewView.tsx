'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useCaptureView } from '../hooks/useCaptureView';
import { fieldCaptureActions, needsReview, useFieldCapture } from '../hooks/useFieldCapture';
import type { OfflineEntry } from '../types/offline-capture.types';

import { ConnectionBanner } from './ConnectionBanner';
import { EntryDetailsDialog } from './EntryDetailsDialog';
import styles from './FieldCapture.module.css';
import { newestFirst, ViewLink } from './parts';
import { ConflictCard, QuotaCard } from './ReviewCards';

/** S-04.8 Sync result & conflicts: what the last sync did, and the entries that need a decision. */
export function ReviewView() {
  const t = useT();
  const { go } = useCaptureView();
  const { entries, lastRun, syncing, progress } = useFieldCapture();
  const [viewing, setViewing] = useState<OfflineEntry | null>(null);
  const [message, setMessage] = useState('');

  const open = entries.filter(needsReview).sort(newestFirst);
  const now = open.filter((e) => !e.reviewLater);
  const later = open.filter((e) => e.reviewLater);

  async function done() {
    await fieldCaptureActions.acknowledgeNotified();
    go('capture');
  }

  const sent = lastRun ? lastRun.synced + lastRun.conflicts + lastRun.quotaHolds : 0;
  const bar = syncing && progress ? progress : lastRun ? { done: sent, total: lastRun.total } : null;

  const card = (entry: OfflineEntry) =>
    entry.status === 'CONFLICT' ? (
      <ConflictCard key={entry.id} entry={entry} onDone={setMessage} />
    ) : (
      <QuotaCard key={entry.id} entry={entry} onDone={setMessage} onView={() => setViewing(entry)} />
    );

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: t('offlineCapture.breadcrumb') }, { label: t('offlineCapture.tabs.review') }]}
        title={t('offlineCapture.review.title')}
        description={t('offlineCapture.review.description')}
        actions={
          <div className={styles.desktopOnly}>
            <ViewLink view="queue" className={buttonClassName({ variant: 'secondary' })}>
              {t('offlineCapture.review.backToQueue')}
            </ViewLink>
            <Button onClick={() => void done()}>{t('offlineCapture.review.done')}</Button>
          </div>
        }
      />
      <ConnectionBanner showResult />

      <section className={styles.progressCard} aria-labelledby="fr19-sent">
        {bar ? (
          <>
            <div className={styles.progressHead}>
              <span id="fr19-sent">{t('offlineCapture.review.sent')}</span>
              <strong>
                {bar.done} / {bar.total}
              </strong>
            </div>
            <progress
              className={styles.progress}
              value={bar.done}
              max={Math.max(bar.total, 1)}
              aria-labelledby="fr19-sent"
            />
            {lastRun && !syncing && (
              <p className={styles.muted}>
                {t('offlineCapture.review.counts', {
                  synced: lastRun.synced,
                  conflicts: lastRun.conflicts,
                  quota: lastRun.quotaHolds,
                })}
              </p>
            )}
          </>
        ) : (
          <p id="fr19-sent" className={styles.muted}>
            {t('offlineCapture.review.noRun')}
          </p>
        )}
      </section>

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <h2 className={styles.sectionTitle}>{t('offlineCapture.review.needsReview')}</h2>
      {now.length === 0 && later.length === 0 && (
        <EmptyState
          icon="check"
          title={t('offlineCapture.review.nothing')}
          text={t('offlineCapture.review.nothingHint')}
        />
      )}
      <div className={styles.reviewGrid}>{now.map(card)}</div>

      {later.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>{t('offlineCapture.review.savedForLater')}</h2>
          <div className={styles.reviewGrid}>{later.map(card)}</div>
        </>
      )}

      <div className={styles.mobileActions}>
        <Button size="lg" fullWidth onClick={() => void done()}>
          {t('offlineCapture.review.done')}
        </Button>
      </div>

      {viewing && (
        <EntryDetailsDialog
          entry={entries.find((e) => e.id === viewing.id) ?? viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}
