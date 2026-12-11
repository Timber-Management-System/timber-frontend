'use client';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportRun } from '../types/accounting-export.types';
import styles from './AccountingExportPage.module.css';

export interface FeedbackBanner {
  tone: 'ok' | 'crit';
  text: string;
}

export interface AccountingExportBannersProps {
  loading: boolean;
  error: boolean;
  feedback: FeedbackBanner | null;
  canCreate: boolean;
  canEdit: boolean;
  canApprove: boolean;
  activeMappingCount: number;
  latestRun: ExportRun | null;
  pendingExceptionCount: number;
  firstPendingExceptionId?: string | null;
  onReload: () => void;
  onInspectRun: (runId: string) => void;
}

export function AccountingExportBanners({
  loading,
  error,
  feedback,
  canCreate,
  canEdit,
  canApprove,
  activeMappingCount,
  latestRun,
  pendingExceptionCount,
  firstPendingExceptionId,
  onReload,
  onInspectRun,
}: AccountingExportBannersProps) {
  const t = useT();

  const pendingAlertText =
    pendingExceptionCount === 1
      ? t('accountingExport.pendingApprovalAlertOne')
      : t('accountingExport.pendingApprovalAlertMany', { count: pendingExceptionCount });

  return (
    <>
      {feedback && <Callout tone={feedback.tone}>{feedback.text}</Callout>}

      {!loading && !error && !canCreate && !canEdit && !canApprove && (
        <Callout tone="info">{t('accountingExport.readOnlyNotice')}</Callout>
      )}

      {!loading && !error && canCreate && activeMappingCount === 0 && (
        <Callout tone="warn">{t('accountingExport.noActiveMappingsAlert')}</Callout>
      )}

      {!loading && !error && canCreate && latestRun?.status === 'FAILED' && (
        <Callout tone="crit">
          <div className={styles.calloutInline}>
            <span>{t('accountingExport.failedRunAlert', { ref: latestRun.reference })}</span>
            <Button variant="ghost" size="sm" onClick={() => onInspectRun(latestRun.id)}>
              {t('accountingExport.viewLatestFailed')}
            </Button>
          </div>
        </Callout>
      )}

      {!loading && !error && canApprove && !canCreate && pendingExceptionCount > 0 && (
        <Callout tone="warn">
          <div className={styles.calloutInline}>
            <span>{pendingAlertText}</span>
            {firstPendingExceptionId && (
              <Button variant="ghost" size="sm" onClick={() => onInspectRun(firstPendingExceptionId)}>
                {t('accountingExport.reviewFlaggedBatch')}
              </Button>
            )}
          </div>
        </Callout>
      )}

      {error && (
        <Callout tone="crit">
          <div className={styles.calloutInline}>
            <span>{t('accountingExport.loadError')}</span>
            <Button variant="secondary" size="sm" onClick={onReload}>
              {t('accountingExport.retryLoad')}
            </Button>
          </div>
        </Callout>
      )}
    </>
  );
}
