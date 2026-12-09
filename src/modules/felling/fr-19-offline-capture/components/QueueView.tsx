'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  inQueue,
  isWaiting,
  needsReview,
  storageUsedBytes,
  syncedToday,
  useFieldCapture,
} from '../hooks/useFieldCapture';
import type { OfflineEntry } from '../types/offline-capture.types';
import { formatBytes } from '../utils/photo';

import { ConnectionBanner } from './ConnectionBanner';
import { DiscardDialog } from './DiscardDialog';
import { EntryDetailsDialog } from './EntryDetailsDialog';
import styles from './FieldCapture.module.css';
import { entryTitle, formatDateTime, StatusBadge, ViewLink } from './parts';
import { SyncNowButton } from './SyncNowButton';

type Popup = { kind: 'view'; entry: OfflineEntry } | { kind: 'discard'; initial: string[] } | null;

/** S-04.7 Pending sync queue: what is on this device, waiting for the server or for a decision. */
export function QueueView() {
  const t = useT();
  const locale = useLocale();
  const canCreate = usePermission('trees-felling', 'C');
  const { entries, loaded } = useFieldCapture();
  const [selected, setSelected] = useState<string[]>([]);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const queued = entries.filter(inQueue);
  const discardable = queued.filter(isWaiting);
  const review = queued.filter(needsReview).length;
  // Selections of entries that have synced or gone since are ignored.
  const liveSelection = selected.filter((id) => discardable.some((e) => e.id === id));
  const allSelected = discardable.length > 0 && liveSelection.length === discardable.length;

  const stats = [
    { label: t('offlineCapture.queue.waiting'), value: String(queued.filter((e) => e.status === 'PENDING').length) },
    { label: t('offlineCapture.queue.failed'), value: String(queued.filter((e) => e.status === 'FAILED').length) },
    { label: t('offlineCapture.queue.syncedToday'), value: String(syncedToday(entries)) },
    { label: t('offlineCapture.queue.storage'), value: formatBytes(storageUsedBytes(entries)), desktopOnly: true },
  ];

  const toggle = (id: string, on: boolean) =>
    setSelected((list) => (on ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id)));

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: t('offlineCapture.breadcrumb') }, { label: t('offlineCapture.tabs.queue') }]}
        title={t('offlineCapture.queue.title')}
        description={t('offlineCapture.queue.description')}
        actions={
          canCreate && (
            <div className={styles.desktopOnly}>
              <Button
                variant="secondary"
                disabled={liveSelection.length === 0}
                onClick={() => setPopup({ kind: 'discard', initial: liveSelection })}
              >
                {t('offlineCapture.queue.discardSelected')}
              </Button>
              <SyncNowButton />
            </div>
          )
        }
      />
      <ConnectionBanner />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {review > 0 && (
        <Callout tone="warn">
          <ViewLink view="review" className={styles.inlineLink}>
            {t('offlineCapture.queue.openReview')} ({review})
          </ViewLink>
        </Callout>
      )}

      <div className={styles.stats}>
        {stats.map((s) => (
          <div
            key={s.label}
            className={[styles.stat, s.desktopOnly && styles.desktopOnlyBlock].filter(Boolean).join(' ')}
          >
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>

      <div className={styles.tableCard}>
        {!loaded ? (
          <p className={styles.muted}>{t('common.loading')}</p>
        ) : queued.length === 0 ? (
          <EmptyState
            icon="check"
            title={t('offlineCapture.queue.empty')}
            text={t('offlineCapture.queue.emptyHint')}
            action={
              canCreate && (
                <ViewLink view="capture" className={buttonClassName({ variant: 'secondary' })}>
                  {t('offlineCapture.queue.emptyAction')}
                </ViewLink>
              )
            }
          />
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">{t('offlineCapture.queue.tableLabel')}</caption>
              <thead>
                <tr>
                  <th scope="col" className={styles.checkCol}>
                    {canCreate && (
                      <input
                        type="checkbox"
                        aria-label={t('offlineCapture.queue.selectAll')}
                        checked={allSelected}
                        disabled={discardable.length === 0}
                        onChange={(e) => setSelected(e.target.checked ? discardable.map((x) => x.id) : [])}
                      />
                    )}
                  </th>
                  <th scope="col">{t('offlineCapture.field.type')}</th>
                  <th scope="col" className={styles.mobileHidden}>
                    {t('offlineCapture.field.recordId')}
                  </th>
                  <th scope="col" className={styles.mobileHidden}>
                    {t('offlineCapture.field.site')}
                  </th>
                  <th scope="col">{t('offlineCapture.field.saved')}</th>
                  <th scope="col">{t('offlineCapture.field.status')}</th>
                  <th scope="col" className={styles.right}>
                    {t('offlineCapture.field.details')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {queued.map((entry) => (
                  <tr key={entry.id}>
                    <td className={styles.checkCol}>
                      {canCreate && isWaiting(entry) && (
                        <input
                          type="checkbox"
                          aria-label={t('offlineCapture.queue.select', { ref: entry.recordId })}
                          checked={liveSelection.includes(entry.id)}
                          onChange={(e) => toggle(entry.id, e.target.checked)}
                        />
                      )}
                    </td>
                    <td>
                      <span className={styles.desktopInline}>{t(`offlineCapture.kinds.${entry.kind}`)}</span>
                      <span className={styles.mobileCell}>
                        <strong>{entryTitle(t, entry)}</strong>
                        <small>{entry.siteLabel}</small>
                      </span>
                    </td>
                    <td className={[styles.mobileHidden, styles.mono].join(' ')}>{entry.recordId}</td>
                    <td className={styles.mobileHidden}>{entry.siteLabel}</td>
                    <td>
                      <span className={styles.desktopInline}>{formatDateTime(entry.savedAt, locale)}</span>
                      <span className={styles.mobileInline}>{formatTime(entry.savedAt, locale)}</span>
                    </td>
                    <td>
                      <StatusBadge status={entry.status} />
                    </td>
                    <td className={styles.right}>
                      <Button variant="secondary" size="sm" onClick={() => setPopup({ kind: 'view', entry })}>
                        {t('common.view')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={[styles.howCard, styles.desktopOnlyBlock].join(' ')}>
        <strong>{t('offlineCapture.queue.howTitle')}</strong>
        <ul>
          <li>{t('offlineCapture.queue.how1')}</li>
          <li>{t('offlineCapture.queue.how2')}</li>
          <li>{t('offlineCapture.queue.how3')}</li>
        </ul>
      </div>
      <p className={[styles.howCard, styles.mobileOnlyBlock].join(' ')}>{t('offlineCapture.queue.mobileHint')}</p>

      {/* Phone: the two actions sit above the bottom navigation (S-04.7 mobile). */}
      {canCreate && (
        <div className={styles.mobileActions}>
          <SyncNowButton variant="secondary" size="lg" />
          <Button variant="secondary" size="lg" onClick={() => setPopup({ kind: 'discard', initial: [] })}>
            {t('offlineCapture.queue.discardMobile')}
          </Button>
        </div>
      )}

      {popup?.kind === 'view' && (
        <EntryDetailsDialog
          entry={entries.find((e) => e.id === popup.entry.id) ?? popup.entry}
          onClose={() => setPopup(null)}
        />
      )}
      {popup?.kind === 'discard' && (
        <DiscardDialog
          entries={discardable}
          initial={popup.initial}
          onClose={() => setPopup(null)}
          onDone={(count) => {
            setSelected([]);
            setMessage(t('offlineCapture.discard.doneMsg', { count }));
          }}
        />
      )}
    </>
  );
}
