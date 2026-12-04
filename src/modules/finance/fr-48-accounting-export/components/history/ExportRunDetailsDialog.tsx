'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { TextField } from '@/shared/components/ui/TextField';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportRun } from '../../types/accounting-export.types';
import { approvalStatusTone, formatPeriodRange, formatRunTimestamp, runStatusTone } from '../status';
import styles from '../AccountingExportPage.module.css';

export interface ExportRunDetailsDialogProps {
  run: ExportRun | null;
  canRetry: boolean;
  canApprove: boolean;
  busy: boolean;
  onClose: () => void;
  onDownload: (run: ExportRun) => void;
  onRetry: (runId: string) => Promise<void>;
  onApprove: (runId: string, note: string) => Promise<void>;
}

export function ExportRunDetailsDialog({
  run,
  canRetry,
  canApprove,
  busy,
  onClose,
  onDownload,
  onRetry,
  onApprove,
}: ExportRunDetailsDialogProps) {
  const t = useT();
  const locale = useLocale();
  const open = Boolean(run);
  const key = run?.id ?? 'closed';

  const [lastKey, setLastKey] = useState(key);
  const [approvalNote, setApprovalNote] = useState('');
  const [failed, setFailed] = useState(false);

  if (key !== lastKey) {
    setLastKey(key);
    setApprovalNote('');
    setFailed(false);
  }

  async function handleRetry() {
    if (!run) return;
    setFailed(false);
    try {
      await onRetry(run.id);
    } catch {
      setFailed(true);
    }
  }

  async function handleApprove() {
    if (!run) return;
    setFailed(false);
    try {
      await onApprove(run.id, approvalNote);
    } catch {
      setFailed(true);
    }
  }

  const showApproveAction = Boolean(run && run.status === 'SUCCESS' && canApprove && run.approvalStatus === 'PENDING');
  const showRetryAction = Boolean(run && run.status === 'FAILED' && canRetry);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('accountingExport.eyebrow')}
      title={run ? t('accountingExport.details.title', { ref: run.reference }) : ''}
      closeLabel={t('accountingExport.details.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          {t('accountingExport.details.close')}
        </Button>
      }
      footer={
        run ? (
          <>
            {run.status === 'SUCCESS' && (
              <Button
                variant="secondary"
                leftIcon={<Icon name="download" size={16} />}
                disabled={busy}
                onClick={() => onDownload(run)}
              >
                {t('accountingExport.details.download')}
              </Button>
            )}
            {showRetryAction && (
              <Button leftIcon={<Icon name="refresh" size={16} />} loading={busy} onClick={handleRetry}>
                {t('accountingExport.details.retry')}
              </Button>
            )}
            {showApproveAction && (
              <Button leftIcon={<Icon name="check" size={16} />} loading={busy} onClick={handleApprove}>
                {t('accountingExport.details.approve')}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {run && (
        <div className={styles.dialogStack}>
          {failed && <Callout tone="crit">{t('accountingExport.details.actionError')}</Callout>}

          {run.status === 'FAILED' && run.errorMessage && (
            <Callout tone="crit" title={t('accountingExport.details.errorTitle')}>
              {run.errorMessage}
            </Callout>
          )}

          <FormSection number="01" title={t('accountingExport.details.sectionSummary')} columns={1}>
            <dl className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.reference')}</dt>
                <dd className={styles.monoCode}>{run.reference}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.status')}</dt>
                <dd>
                  <Badge tone={runStatusTone(run.status)}>{t(`accountingExport.history.status.${run.status}`)}</Badge>
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.ranAt')}</dt>
                <dd>{formatRunTimestamp(run.ranAt, locale)}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.system')}</dt>
                <dd>
                  {t(`accountingExport.systems.${run.system}`)} · {t(`accountingExport.modes.${run.mode}`)}
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.period')}</dt>
                <dd className={styles.tabularNum}>{formatPeriodRange(run.periodStart, run.periodEnd)}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.records')}</dt>
                <dd className={styles.tabularNum}>
                  {run.recordCount === null ? '—' : run.recordCount.toLocaleString()}
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.scopes')}</dt>
                <dd>{run.scopes.map((s) => t(`accountingExport.scopes.${s}`)).join(', ')}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.triggeredBy')}</dt>
                <dd>{run.triggeredBy}</dd>
              </div>
            </dl>
          </FormSection>

          {run.status === 'SUCCESS' && (
            <FormSection number="02" title={t('accountingExport.details.sectionApproval')} columns={1}>
              <dl className={styles.detailGrid}>
                <div className={styles.detailItem}>
                  <dt>{t('accountingExport.details.approvalStatus')}</dt>
                  <dd>
                    <Badge tone={approvalStatusTone(run.approvalStatus)}>
                      {t(`accountingExport.history.approval.${run.approvalStatus}`)}
                    </Badge>
                  </dd>
                </div>
                {run.approvedBy && (
                  <div className={styles.detailItem}>
                    <dt>{t('accountingExport.details.approvedBy')}</dt>
                    <dd>
                      {run.approvedBy}
                      {run.approvedAt ? ` · ${formatRunTimestamp(run.approvedAt, locale)}` : ''}
                    </dd>
                  </div>
                )}
                {run.approvalNote && (
                  <div className={styles.detailItemFull}>
                    <dt>{t('accountingExport.details.approvalNote')}</dt>
                    <dd>{run.approvalNote}</dd>
                  </div>
                )}
              </dl>

              {showApproveAction && (
                <FullWidth>
                  <TextField
                    label={t('accountingExport.details.approvalNote')}
                    placeholder={t('accountingExport.details.approvalNotePlaceholder')}
                    value={approvalNote}
                    disabled={busy}
                    onChange={(e) => setApprovalNote(e.target.value)}
                  />
                </FullWidth>
              )}
            </FormSection>
          )}
        </div>
      )}
    </Dialog>
  );
}
