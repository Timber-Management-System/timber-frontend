'use client';

import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { inQueue, useFieldCapture } from '../hooks/useFieldCapture';

import styles from './FieldCapture.module.css';
import { entryTitle, StatusBadge, ViewLink } from './parts';
import { SyncNowButton } from './SyncNowButton';

/** Right-hand panel on the capture screen (S-04.1): what is still on this device. */
export function SavedOnDevice() {
  const t = useT();
  const locale = useLocale();
  const canCreate = usePermission('trees-felling', 'C');
  const { entries } = useFieldCapture();
  const queued = entries.filter(inQueue);

  return (
    <section className={styles.savedCard} aria-labelledby="fr19-saved-title">
      <header className={styles.savedHead}>
        <h2 id="fr19-saved-title" className={styles.cardTitle}>
          {t('offlineCapture.saved.title')}
        </h2>
        <span className={styles.countPill}>{queued.length}</span>
      </header>

      {queued.length === 0 ? (
        <p className={styles.savedEmpty}>{t('offlineCapture.saved.empty')}</p>
      ) : (
        <ul className={styles.savedList}>
          {queued.map((entry) => (
            <li key={entry.id}>
              <ViewLink
                view={entry.status === 'CONFLICT' || entry.status === 'QUOTA_HOLD' ? 'review' : 'queue'}
                className={styles.savedItem}
              >
                <span>
                  <strong>{entryTitle(t, entry)}</strong>
                  <small>
                    {t('offlineCapture.saved.meta', { site: entry.siteLabel, time: formatTime(entry.savedAt, locale) })}
                  </small>
                </span>
                <StatusBadge status={entry.status} />
              </ViewLink>
            </li>
          ))}
        </ul>
      )}

      <p className={styles.savedFooter}>{t('offlineCapture.saved.footer')}</p>
      {canCreate && <SyncNowButton variant="secondary" fullWidth />}
    </section>
  );
}
