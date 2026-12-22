'use client';

import { useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportDownloadFormat, ExportRun } from '../../types/accounting-export.types';
import styles from '../AccountingExportPage.module.css';
import {
  approvalStatusTone,
  createIdempotencyKey,
  evaluateRunApproval,
  formatPeriodRange,
  formatRunTimestamp,
  runStatusTone,
} from '../status';

type PendingConfirmAction = 'approve' | 'retry' | null;

export interface ExportRunDetailsDialogProps {
  run: ExportRun | null;
  currentUserId?: string;
  canRetry: boolean;
  canApprove: boolean;
  busy: boolean;
  onClose: () => void;
  onDownload: (run: ExportRun, format?: ExportDownloadFormat) => Promise<void>;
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
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<ExportDownloadFormat | null>(null);
  const [downloadFailed, setDownloadFailed] = useState(false);

  if (key !== lastKey) {
    setLastKey(key);
    setApprovalNote('');
    setPendingConfirm(null);
    setActionError(null);
    setDownloadFailed(false);
  }

  const isOverlap = Boolean(run?.overlapFlag);
  const isSignedOff = run?.approvalStatus === 'APPROVED';
  const showOverlapNotice = Boolean(run && run.status === 'SUCCESS' && isOverlap);
  const overlapRefCount = run?.overlapRefs?.length ?? 0;
  const overlapRefsText = overlapRefCount > 0 ? run!.overlapRefs!.join(', ') : null;
  const { canSignOff, selfApprovalBlocked } = evaluateRunApproval(run, canApprove, currentUserId);
  const showRetryAction = Boolean(run && run.status === 'FAILED' && canRetry);
  const isBusy = busy || downloadingFormat !== null;

  function resolveActionError(err: unknown): string {
    if (err instanceof ApiError) {
      if (err.code === 'SELF_APPROVAL_NOT_ALLOWED') {
        return t('accountingExport.details.selfApprovalBlocked');
      }
      if (err.serverMessage) {
        return err.serverMessage;
      }
    }
    return t('accountingExport.details.actionError');
  }

  async function handleDownload(format: ExportDownloadFormat) {
    if (!run || isBusy) return;
    setDownloadFailed(false);
    setDownloadingFormat(format);
    try {
      await onDownload(run, format);
    } catch {
      setDownloadFailed(true);
    } finally {
      setDownloadingFormat(null);
    }
  }

  async function handleRetry() {
    if (!run || isBusy) return;
    setActionError(null);
    if (!retryKeyRef.current || retryKeyRef.current.runId !== run.id) {
      retryKeyRef.current = { runId: run.id, key: createIdempotencyKey() };
    }
    try {
      await onRetry(run.id, retryKeyRef.current.key);
      retryKeyRef.current = null;
      setPendingConfirm(null);
    } catch (err) {
      setActionError(resolveActionError(err));
    }
  }

  async function handleApprove() {
    if (!run || isBusy) return;
    setActionError(null);
    try {
      await onApprove(run.id, approvalNote);
      setPendingConfirm(null);
    } catch (err) {
      setActionError(resolveActionError(err));
      if (err instanceof ApiError && err.code === 'SELF_APPROVAL_NOT_ALLOWED') {
        setPendingConfirm(null);
      }
    }
  }

  function handleClose() {
    if (isBusy) return;
    retryKeyRef.current = null;
    onClose();
  }

  const statusKey = isOverlap
    ? `accountingExport.history.exceptionApproval.${run?.approvalStatus ?? 'PENDING'}`
    : `accountingExport.history.approval.${run?.approvalStatus ?? 'PENDING'}`;
  const noteLabel = isOverlap
    ? t('accountingExport.details.approvalNote')
    : t('accountingExport.details.reconciliationNote');
  const notePlaceholder = isOverlap
    ? t('accountingExport.details.approvalNotePlaceholder')
    : t('accountingExport.details.reconciliationNotePlaceholder');
  const overlapTitle = t(
    isSignedOff ? 'accountingExport.details.overlapSignedOffTitle' : 'accountingExport.details.overlapNoticeTitle',
  );
  const overlapBodyKey = overlapRefsText
    ? isSignedOff
      ? overlapRefCount === 1
        ? 'accountingExport.details.overlapSignedOffBodyOne'
        : 'accountingExport.details.overlapSignedOffBodyMany'
      : overlapRefCount === 1
        ? 'accountingExport.details.overlapNoticeBodyOne'
        : 'accountingExport.details.overlapNoticeBodyMany'
    : isSignedOff
      ? 'accountingExport.details.overlapSignedOffBodyNoRefs'
      : 'accountingExport.details.overlapNoticeBodyNoRefs';
  const overlapBody = overlapRefsText ? t(overlapBodyKey, { refs: overlapRefsText }) : t(overlapBodyKey);
  const confirmPrompt =
    pendingConfirm === 'retry'
      ? t('accountingExport.details.confirmRetryPrompt')
      : isOverlap
        ? t('accountingExport.details.confirmSignOffPrompt')
        : t('accountingExport.details.confirmReconcilePrompt');
  const showConfirmBar =
    (pendingConfirm === 'retry' && showRetryAction) || (pendingConfirm === 'approve' && canSignOff);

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
              <>
                <Button
                  variant="secondary"
                  leftIcon={<Icon name="download" size={16} />}
                  loading={downloadingFormat === 'csv'}
                  disabled={busy || downloadingFormat === 'json'}
                  onClick={() => handleDownload('csv')}
                >
                  {t('accountingExport.details.downloadCsv')}
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={<Icon name="download" size={16} />}
                  loading={downloadingFormat === 'json'}
                  disabled={busy || downloadingFormat === 'csv'}
                  onClick={() => handleDownload('json')}
                >
                  {t('accountingExport.details.downloadJson')}
                </Button>
              </>
            )}
            {showRetryAction && pendingConfirm !== 'retry' && (
              <Button
                leftIcon={<Icon name="refresh" size={16} />}
                disabled={isBusy}
                onClick={() => setPendingConfirm('retry')}
              >
                {t('accountingExport.details.retry')}
              </Button>
            )}
            {canSignOff && pendingConfirm !== 'approve' && (
              <Button
                leftIcon={<Icon name="check" size={16} />}
                disabled={isBusy}
                onClick={() => setPendingConfirm('approve')}
              >
                {isOverlap ? t('accountingExport.details.approve') : t('accountingExport.details.reconcile')}
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {run && (
        <div className={styles.dialogStack}>
          {actionError && <Callout tone="crit">{actionError}</Callout>}
          {downloadFailed && <Callout tone="crit">{t('accountingExport.details.downloadError')}</Callout>}

          {run.status === 'FAILED' && run.errorMessage && (
            <Callout tone="crit" title={t('accountingExport.details.errorTitle')}>
              {run.errorMessage}
            </Callout>
          )}

          {showOverlapNotice && (
            <Callout tone={isSignedOff ? 'info' : 'warn'} title={overlapTitle}>
              {overlapBody}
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
                  {run.recordCount == null ? '-' : run.recordCount.toLocaleString()}
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>{t('accountingExport.details.scopes')}</dt>
                <dd>{(run.scopes ?? []).map((s) => t(`accountingExport.scopes.${s}`)).join(', ')}</dd>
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

          {showConfirmBar && (
            <div className={styles.dirtyBar} role="alert">
              <span className={styles.dirtyText}>{confirmPrompt}</span>
              <div className={styles.dirtyActions}>
                <Button variant="secondary" size="sm" disabled={isBusy} onClick={() => setPendingConfirm(null)}>
                  {t('accountingExport.mapping.cancel')}
                </Button>
                <Button
                  size="sm"
                  loading={busy}
                  disabled={downloadingFormat !== null}
                  onClick={pendingConfirm === 'retry' ? handleRetry : handleApprove}
                >
                  {t('accountingExport.details.confirmAction')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
