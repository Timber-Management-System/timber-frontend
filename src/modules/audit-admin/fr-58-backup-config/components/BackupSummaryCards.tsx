import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useText } from '../hooks/useText';
import type { BackupSummary } from '../types/backupConfig';
import { StatusBadge } from './BackupBadge';
import styles from './BackupSummaryCards.module.css';
import { formatBytes, formatDate, formatDateTime } from './format';

const P = 'backupConfig.backups.cards.'; 

interface BackupSummaryCardsProps {
  summary: BackupSummary | null;
  isLoading: boolean;
}

interface Card {
  key: string;
  label: string;
  icon: IconName;
  tone: 'ok' | 'warn';
  value: ReactNode;
  sub?: ReactNode;
}

export function BackupSummaryCards({ summary, isLoading }: BackupSummaryCardsProps) {
  const t = useText();
  const placeholder = isLoading ? <span className={styles.skeleton} /> : '—';
  const usedPercent =
    summary && summary.storageLimitBytes > 0 ? (summary.storageUsedBytes / summary.storageLimitBytes) * 100 : 0;

  const cards: Card[] = [
    {
      key: 'last',
      label: t(`${P}last`),
      icon: 'check',
      tone: 'ok',
      value: summary ? (summary.lastBackupAt ? formatDateTime(summary.lastBackupAt) : t(`${P}noneYet`)) : placeholder,
      sub: summary?.lastBackupStatus && <StatusBadge status={summary.lastBackupStatus} />,
    },
    {
      key: 'next',
      label: t(`${P}next`),
      icon: 'calendar',
      tone: 'warn',
      value: summary ? (summary.nextBackupAt ? formatDateTime(summary.nextBackupAt) : t(`${P}scheduleOff`)) : placeholder,
    },
    {
      key: 'retention',
      label: t(`${P}retention`),
      icon: 'shield',
      tone: 'ok',
      value: summary ? t(`${P}retentionDays`, { days: summary.retentionDays }) : placeholder,
      sub: summary?.oldestBackupAt && t(`${P}oldestKept`, { date: formatDate(summary.oldestBackupAt) }),
    },
    {
      key: 'storage',
      label: t(`${P}storage`),
      icon: 'box',
      tone: 'warn',
      value: summary ? formatBytes(summary.storageUsedBytes) : placeholder,
      sub: summary && (
        <>
          {t(`${P}storageOf`, { limit: formatBytes(summary.storageLimitBytes) })}
          <span className={styles.bar} aria-hidden="true">
            <span className={styles.fill} style={{ width: `${Math.min(100, usedPercent)}%` }} />
          </span>
        </>
      ),
    },
  ];

  return (
    <section
      className={`${styles.grid} ${isLoading && summary ? styles.refreshing : ''}`}
      aria-label={t('backupConfig.backups.overview')}
      aria-busy={isLoading}
    >
      {cards.map(({ key, label, icon, tone, value, sub }) => (
        <article key={key} className={styles.card}>
          <div className={styles.top}>
            <h2 className={styles.label}>{label}</h2>
            <span className={`${styles.chip} ${styles[tone]}`} aria-hidden="true">
              <Icon name={icon} size={18} />
            </span>
          </div>
          <p className={styles.value}>{value}</p>
          {sub ? <div className={styles.sub}>{sub}</div> : null}
        </article>
      ))}
    </section>
  );
}