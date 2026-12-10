import { StatTiles, type StatTile } from '@/shared/components/ui/StatTiles';
import { useText } from '../hooks/useText';
import type { BackupSummary } from '../types/backupConfig';
import { StatusBadge } from './BackupBadge';
import { formatBytes, formatDate, formatDateTime } from './format';

const P = 'backupConfig.backups.cards.';

interface BackupSummaryCardsProps {
  summary: BackupSummary | null;
  isLoading: boolean;
}

/** Backup status in the shared StatTiles; storage used shows as a bar (the shared Meter). */
export function BackupSummaryCards({ summary, isLoading }: BackupSummaryCardsProps) {
  const t = useText();
  const placeholder = isLoading ? '…' : '-';
  const failed = summary?.lastBackupStatus === 'FAILED';

  const tiles: StatTile[] = [
    {
      id: 'last',
      icon: 'check',
      label: t(`${P}last`),
      tone: summary?.lastBackupStatus ? (failed ? 'crit' : 'ok') : 'neutral',
      value: summary ? (summary.lastBackupAt ? formatDateTime(summary.lastBackupAt) : t(`${P}noneYet`)) : placeholder,
      hint: summary?.lastBackupStatus && <StatusBadge status={summary.lastBackupStatus} />,
    },
    {
      id: 'next',
      icon: 'calendar',
      label: t(`${P}next`),
      value: summary
        ? summary.nextBackupAt
          ? formatDateTime(summary.nextBackupAt)
          : t(`${P}scheduleOff`)
        : placeholder,
    },
    {
      id: 'retention',
      icon: 'shield',
      label: t(`${P}retention`),
      value: summary ? t(`${P}retentionDays`, { days: summary.retentionDays }) : placeholder,
      hint: summary?.oldestBackupAt && t(`${P}oldestKept`, { date: formatDate(summary.oldestBackupAt) }),
    },
    {
      id: 'storage',
      icon: 'box',
      label: t(`${P}storage`),
      value: summary ? formatBytes(summary.storageUsedBytes) : placeholder,
      hint: summary && t(`${P}storageOf`, { limit: formatBytes(summary.storageLimitBytes) }),
      progress:
        summary && summary.storageLimitBytes > 0
          ? { value: summary.storageUsedBytes, max: summary.storageLimitBytes, label: t(`${P}storage`) }
          : undefined,
    },
  ];

  return (
    <div aria-busy={isLoading}>
      <StatTiles label={t('backupConfig.backups.overview')} tiles={tiles} />
    </div>
  );
}
