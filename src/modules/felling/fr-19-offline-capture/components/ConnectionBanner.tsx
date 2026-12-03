'use client';

import { Icon } from '@/shared/components/ui/Icon';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { isWaiting, needsReview, useFieldCapture } from '../hooks/useFieldCapture';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

import styles from './FieldCapture.module.css';
import { formatDateTime } from './parts';

/**
 * Grey band under the page title (S-04.1 / S-04.7 / S-04.8): connection state, what is on the device,
 * and when it last synced. `showResult` shows the last sync summary instead (review screen).
 */
export function ConnectionBanner({ showResult = false }: { showResult?: boolean }) {
  const t = useT();
  const locale = useLocale();
  const online = useOnlineStatus();
  const { entries, syncing, progress, lastRun, reference } = useFieldCapture();

  const waiting = entries.filter(isWaiting).length;
  const review = entries.filter(needsReview).length;
  const lastSyncAt = lastRun?.finishedAt ?? reference?.fetchedAt;
  const lastSynced = lastSyncAt
    ? t('offlineCapture.banner.lastSynced', { time: formatDateTime(lastSyncAt, locale) })
    : t('offlineCapture.banner.neverSynced');

  let title: string;
  let text: string;
  if (!online) {
    title = t('offlineCapture.banner.offlineTitle');
    text = waiting ? `${t('offlineCapture.banner.saved', { count: waiting })} · ${lastSynced}` : lastSynced;
  } else if (syncing && progress) {
    title = t('offlineCapture.banner.syncingTitle');
    text = t('offlineCapture.banner.syncingText', progress);
  } else if (showResult && lastRun) {
    title = t('offlineCapture.banner.finishedTitle');
    text = t('offlineCapture.banner.finishedText', {
      time: formatDateTime(lastRun.finishedAt, locale),
      synced: lastRun.synced,
      review,
    });
  } else {
    title = t('offlineCapture.banner.onlineTitle');
    text = waiting ? `${t('offlineCapture.banner.saved', { count: waiting })} · ${lastSynced}` : lastSynced;
  }

  return (
    <div className={[styles.banner, online ? styles.bannerOnline : styles.bannerOffline].join(' ')} role="status">
      <Icon name={online ? (syncing ? 'refresh' : 'check') : 'wifiOff'} size={18} className={styles.bannerIcon} />
      <div className={styles.bannerText}>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
      <span className={styles.pill}>
        {online ? t('offlineCapture.banner.online') : t('offlineCapture.banner.offline')}
      </span>
    </div>
  );
}
