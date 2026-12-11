'use client';

import { useCallback, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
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
import { CONFIG_SECTIONS, ConfigTab, type ConfigSection } from './ConfigTab';
import { RestoreDialog } from './RestoreDialog';
import { Tabs, type TabItem } from './Tabs';

const TABS = ['backups', 'config'] as const;
type Tab = (typeof TABS)[number];

const pick = <T extends string>(allowed: readonly T[], value: string | null, fallback: T): T =>
  allowed.find((item) => item === value) ?? fallback;

export function BackupConfigPage() {
  const t = useText();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = pick(TABS, searchParams.get('tab'), 'backups');
  const section = pick(CONFIG_SECTIONS, searchParams.get('section'), 'general');

  const navigate = (next: { tab?: Tab; section?: ConfigSection }) => {
    const nextTab = next.tab ?? tab;
    const nextSection = next.section ?? section;
    const params = new URLSearchParams();

    if (nextTab !== 'backups') params.set('tab', nextTab);
    if (nextTab === 'config' && nextSection !== 'general') params.set('section', nextSection);

    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const backups = useBackups();
  const [scheduleVersion, setScheduleVersion] = useState(0);
  const { summary, isLoading: isSummaryLoading } = useBackupSummary(
    `${backups.hasRunning ? 'running' : 'idle'}|${scheduleVersion}`,
  );
  const { run, isStarting, errorCode } = useRunBackup(backups.refresh);
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const isBusy = isStarting || backups.hasRunning;
  const handleScheduleSaved = useCallback(() => setScheduleVersion((version) => version + 1), []);

  const tabItems: TabItem<Tab>[] = TABS.map((value) => ({ value, label: t(`backupConfig.tabs.${value}`) }));

  const breadcrumb =
    tab === 'backups'
      ? [
          { label: t('backupConfig.breadcrumb.administration') },
          { label: t('backupConfig.breadcrumb.backups') },
        ]
      : [
          { label: t('backupConfig.breadcrumb.administration') },
          { label: t('backupConfig.breadcrumb.backups'), href: pathname },
          { label: t('backupConfig.breadcrumb.config') },
        ];

  return (
    <section className={styles.view} aria-label={t('backupConfig.title')}>
      <PageHeader
        breadcrumb={breadcrumb}
        title={t('backupConfig.title')}
        description={t('backupConfig.subtitle')}
        actions={
          tab === 'backups' ? (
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
          ) : undefined
        }
      />

      <Tabs
        items={tabItems}
        value={tab}
        label={t('backupConfig.tabs.aria')}
        idPrefix="backup-config"
        onChange={(next) => navigate({ tab: next })}
      />

      <div role="tabpanel" id={`backup-config-panel-${tab}`} aria-labelledby={`backup-config-tab-${tab}`} className={styles.panel}>
        {tab === 'backups' ? (
          <>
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
          </>
        ) : (
          <ConfigTab section={section} onSectionChange={(next) => navigate({ section: next })} />
        )}
      </div>

      <RestoreDialog backup={restoreTarget} onClose={() => setRestoreTarget(null)} />
    </section>
  );
}