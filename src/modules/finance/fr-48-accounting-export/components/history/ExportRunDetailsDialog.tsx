'use client';

import { useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { TextField } from '@/shared/components/ui/TextField';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportRun } from '../../types/accounting-export.types';
import styles from '../AccountingExportPage.module.css';
import {
  approvalStatusTone,
  createIdempotencyKey,
  evaluateRunApproval,
  formatPeriodRange,
  formatRunTimestamp,
  runStatusTone,
} from '../status';

export interface ExportRunDetailsDialogProps {
  run: ExportRun | null;
  currentUserId?: string;
  canRetry: boolean;
  canApprove: boolean;
  busy: boolean;
  onClose: () => void;
  onDownload: (run: ExportRun) => Promise<void>;
  onRetry: (runId: string, idempotencyKey: string) => Promise<void>;
  onApprove: (runId: string, note: string) => Promise<void>;
}

export function ExportRunDetailsDialog({
  run,
  currentUserId,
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
  const retryKeyRef = useRef<{ runId: string; key: string } | null>(null);

  const [lastKey, setLastKey] = useState(key);
  const [approvalNote, setApprovalNote] = useState('');
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  if (key !== lastKey) {
    setLastKey(key);
    setApprovalNote('');
    setFailed(false);
    setDownloadFailed(false);
  }

  async function handleDownload() {
    if (!run || downloading) return;
    setDownloadFailed(false);
    setDownloading(true);
    try {
      await onDownload(run);
    } catch {
      setDownloadFailed(true);
    } finally {
      setDownloading(false);
    }
  }

  async function handleRetry() {
    if (!run) return;
    setFailed(false);
    if (!retryKeyRef.current || retryKeyRef.current.runId !== run.id) {
      retryKeyRef.current = { runId: run.id, key: createIdempotencyKey() };
    }
    try {
      await onRetry(run.id, retryKeyRef.current.key);
      retryKeyRef.current = null;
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

  function handleClose() {
    if (busy || downloading) return;
    retryKeyRef.current = null;
    onClose();
  }

  const isOverlap = Boolean(run?.overlapFlag);
  const { canSignOff, selfApprovalBlocked } = evaluateRunApproval(run, canApprove, currentUserId);
  const showRetryAction = Boolean(run && run.status === 'FAILED' && canRetry);
  const isBusy = busy || downloading;
  const downloadLabel =
    run?.mode === 'API_SYNC' ? t('accountingExport.details.downloadJson') : t('accountingExport.details.downloadCsv');
  const statusKey = isOverlap
    ? `accountingExport.history.exceptionApproval.${run?.approvalStatus ?? 'PENDING'}`
    : `accountingExport.history.approval.${run?.approvalStatus ?? 'PENDING'}`;
  const noteLabel = isOverlap
    ? t('accountingExport.details.approvalNote')
    : t('accountingExport.details.reconciliationNote');
  const notePlaceholder = isOverlap
    ? t('accountingExport.details.approvalNotePlaceholder')
    : t('accountingExport.details.reconciliationNotePlaceholder');

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('accountingExport.eyebrow')}
      title={run ? t('accountingExport.details.title', { ref: run.reference }) : ''}
      closeLabel={t('accountingExport.details.close')}
      dismissible={!isBusy}
      footerStart={
        <Button variant="secondary" disabled={isBusy} onClick={handleClose}>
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
                loading={downloading}
                disabled={busy}
                onClick={handleDownload}
              >
                {downloadLabel}
              </Button>
            )}
            {showRetryAction && (
              <Button leftIcon={<Icon name="refresh" size={16} />} loading={busy} onClick={handleRetry}>
                {t('accountingExport.details.retry')}
              </Button>
            )}
            {canSignOff && (
              <Button leftIcon={<Icon name="check" size={16} />} loading={busy} onClick={handleApprove}>
                {isOverlap ? t('accountingExport.details.approve') : t('accountingExport.details.reconcile')}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {run && (
        <div className={styles.dialogStack}>
          {failed && <Callout tone="crit">{t('accountingExport.details.actionError')}</Callout>}
          {downloadFailed && <Callout tone="crit">{t('accountingExport.details.downloadError')}</Callout>}

          {run.status === 'FAILED' && run.errorMessage && (
            <Callout tone="crit" title={t('accountingExport.details.errorTitle')}>
              {run.errorMessage}
            </Callout>
          )}

          {isOverlap && run.overlapRefs && run.overlapRefs.length > 0 && (
            <Callout tone="warn" title={t('accountingExport.details.overlapNoticeTitle')}>
              {t('accountingExport.details.overlapNoticeBody', { refs: run.overlapRefs.join(', ') })}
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
                  {run.recordCount === null ? '-' : run.recordCount.toLocaleString()}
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
              {run.overlapReason && (
                <div className={styles.detailItemFull}>
                  <dt>{t('accountingExport.details.overlapReason')}</dt>
                  <dd>{run.overlapReason}</dd>
                </div>
              )}
            </dl>
          </FormSection>

          {run.status === 'SUCCESS' && (
            <FormSection number="02" title={t('accountingExport.details.sectionApproval')} columns={1}>
              <dl className={styles.detailGrid}>
                <div className={styles.detailItem}>
                  <dt>
                    {isOverlap
                      ? t('accountingExport.details.signOffStatus')
                      : t('accountingExport.details.approvalStatus')}
                  </dt>
                  <dd>
                    <Badge tone={approvalStatusTone(run.approvalStatus)}>{t(statusKey)}</Badge>
                  </dd>
                </div>
                {run.approvedBy && (
                  <div className={styles.detailItem}>
                    <dt>
                      {isOverlap
                        ? t('accountingExport.details.approvedBy')
                        : t('accountingExport.details.reconciledBy')}
                    </dt>
                    <dd>
                      {run.approvedBy}
                      {run.approvedAt ? ` · ${formatRunTimestamp(run.approvedAt, locale)}` : ''}
                    </dd>
                  </div>
                )}
                {run.approvalNote && (
                  <div className={styles.detailItemFull}>
                    <dt>{noteLabel}</dt>
                    <dd>{run.approvalNote}</dd>
                  </div>
                )}
              </dl>

              {selfApprovalBlocked && (
                <FullWidth>
                  <Callout tone="warn">{t('accountingExport.details.selfApprovalBlocked')}</Callout>
                </FullWidth>
              )}

              {canSignOff && (
                <FullWidth>
                  <TextField
                    label={noteLabel}
                    placeholder={notePlaceholder}
                    value={approvalNote}
                    disabled={isBusy}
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
