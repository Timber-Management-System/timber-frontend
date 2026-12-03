'use client';

import { useCallback, useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { backupDownloadUrl } from '../api/backupConfigApi';
import { useBackupSummary } from '../hooks/useBackupSummary';
import { useBackups } from '../hooks/useBackups';
import { useRunBackup } from '../hooks/useRunBackup';
import { useText } from '../hooks/useText';
import type { BackupRecord } from '../types/backupConfig';
import { BackupHistory } from './BackupHistory';
import styles from './BackupConfigPage.module.css';
import { BackupSchedulePanel } from './BackupSchedulePanel';
import { BackupSummaryCards } from './BackupSummaryCards';
import { RestoreDialog } from './RestoreDialog';

export function BackupConfigPage() {
  const t = useText();
  const backups = useBackups();
  const [scheduleVersion, setScheduleVersion] = useState(0);
  const { summary, isLoading: isSummaryLoading } = useBackupSummary(
    `${backups.hasRunning ? 'running' : 'idle'}|${scheduleVersion}`,
  );
  const { run, isStarting, errorCode } = useRunBackup(backups.refresh);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const isBusy = isStarting || backups.hasRunning;
  const handleScheduleSaved = useCallback(() => setScheduleVersion((version) => version + 1), []);

  return (
    <section className={styles.view} aria-labelledby="backup-config-title">
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <span className={styles.titleIcon} aria-hidden="true">
            <Icon name="shield" />
          </span>
          <div>
            <h1 id="backup-config-title" className={styles.title}>
              {t('backupConfig.title')}
            </h1>
            <p className={styles.subtitle}>{t('backupConfig.subtitle')}</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          {errorCode && (
            <p className={styles.error} role="alert">
              {t(`backupConfig.errors.${errorCode}`)}
            </p>
          )}
          <Button loading={isBusy} onClick={run}>
            {t(isBusy ? 'backupConfig.backups.running' : 'backupConfig.backups.run')}
          </Button>
        </div>
      </header>

      <BackupSummaryCards summary={summary} isLoading={isSummaryLoading} />

      <div className={styles.columns}>
        <BackupHistory
          data={backups.data}
          isLoading={backups.isLoading}
          hasError={backups.hasError}
          type={backups.type}
          page={backups.page}
          totalPages={backups.totalPages}
          downloadUrl={backupDownloadUrl}
          onTypeChange={backups.changeType}
          onPageChange={backups.setPage}
          onRetry={backups.retry}
          onRestore={setRestoreTarget}
        />
        <BackupSchedulePanel onSaved={handleScheduleSaved} />
      </div>

      <RestoreDialog backup={restoreTarget} onClose={() => setRestoreTarget(null)} />
    </section>
  );
}
