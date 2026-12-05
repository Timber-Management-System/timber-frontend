'use client';

import { useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useAccountingExport } from '../hooks/useAccountingExport';
import {
  hasErrors,
  validateConnectionConfig,
  type ConnectionField,
  type ValidationErrors,
} from '../schemas/accounting-export.schema';
import type {
  AccountingConnectionConfig,
  AccountingExportPopup,
  AccountMappingInput,
  ExportDownloadFormat,
} from '../types/accounting-export.types';
import { AccountingExportBanners, type FeedbackBanner } from './AccountingExportBanners';
import styles from './AccountingExportPage.module.css';
import { AccountingExportSkeleton } from './AccountingExportSkeleton';
import { ConnectionCard } from './connection/ConnectionCard';
import { ExportHistoryCard } from './history/ExportHistoryCard';
import { ExportRunDetailsDialog } from './history/ExportRunDetailsDialog';
import { AccountMappingCard } from './mapping/AccountMappingCard';
import { AccountMappingDialog } from './mapping/AccountMappingDialog';
import { RunExportConfirmDialog } from './RunExportConfirmDialog';
import { ACCOUNTING_EXPORT_AREA, findOverlapSummary, isConnectionDirty } from './status';

export function AccountingExportPage() {
  const t = useT();
  const canCreate = usePermission(ACCOUNTING_EXPORT_AREA, 'C');
  const canEdit = usePermission(ACCOUNTING_EXPORT_AREA, 'U');
  const canApprove = usePermission(ACCOUNTING_EXPORT_AREA, 'A');

  const {
    workspace,
    currentUserId,
    loading,
    error,
    busyAction,
    testResult,
    clearTestResult,
    reload,
    saveConfig,
    testConnection,
    runExport,
    retryRun,
    approveRun,
    saveMapping,
    toggleMapping,
    downloadRun,
  } = useAccountingExport();

  const [draftConfig, setDraftConfig] = useState<AccountingConnectionConfig | null>(null);
  const [configErrors, setConfigErrors] = useState<ValidationErrors<ConnectionField>>({});
  const [popup, setPopup] = useState<AccountingExportPopup>({ type: 'none' });
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const activeConfig = draftConfig ?? workspace?.config ?? null;
  const dirty = Boolean(workspace && draftConfig && isConnectionDirty(workspace.config, draftConfig));
  const activeMappingCount = workspace?.mappings.filter((m) => m.active).length ?? 0;
  const overlap =
    workspace && activeConfig ? findOverlapSummary(workspace.runs, activeConfig) : { runs: [], scopes: [] };
  const isModalOpen = popup.type !== 'none';

  useEffect(() => {
    if (!dirty) return;
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    if (!isModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isModalOpen]);

  const latestRun = workspace?.runs[0] ?? null;
  const pendingApprovalCount =
    workspace?.runs.filter((r) => r.status === 'SUCCESS' && r.approvalStatus === 'PENDING').length ?? 0;
  const selectedRun = popup.type === 'run-details' ? (workspace?.runs.find((r) => r.id === popup.runId) ?? null) : null;
  const editingMapping =
    popup.type === 'mapping-form' && popup.mappingId
      ? (workspace?.mappings.find((m) => m.id === popup.mappingId) ?? null)
      : null;
  const togglingMapping =
    popup.type === 'mapping-toggle' ? (workspace?.mappings.find((m) => m.id === popup.mappingId) ?? null) : null;

  function validateActiveConfig(): boolean {
    if (!activeConfig) return false;
    const nextErrors = validateConnectionConfig(activeConfig);
    setConfigErrors(nextErrors);
    return !hasErrors(nextErrors);
  }

  function handleConfigChange(next: AccountingConnectionConfig) {
    setDraftConfig(next);
    setConfigErrors({});
    clearTestResult();
  }

  async function handleSaveConfig() {
    if (!activeConfig || !validateActiveConfig()) return;
    setFeedback(null);
    try {
      await saveConfig(activeConfig);
      setDraftConfig(null);
      setFeedback({ tone: 'ok', text: t('accountingExport.connection.savedMsg') });
    } catch {
      setFeedback({ tone: 'crit', text: t('accountingExport.connection.saveError') });
    }
  }

  async function handleTestConnection() {
    if (!activeConfig || !validateActiveConfig()) return;
    setFeedback(null);
    try {
      await testConnection(activeConfig);
    } catch {
      setFeedback({ tone: 'crit', text: t('accountingExport.testResult.failed') });
    }
  }

  function handleOpenRunConfirm() {
    if (activeMappingCount === 0) {
      setFeedback({ tone: 'crit', text: t('accountingExport.noActiveMappingsAlert') });
      return;
    }
    if (!validateActiveConfig()) return;
    setFeedback(null);
    setPopup({ type: 'run-confirm' });
  }

  async function handleConfirmRun(idempotencyKey: string, downloadFormats: ExportDownloadFormat[]) {
    if (!activeConfig) return;
    const created = await runExport(activeConfig, idempotencyKey);
    setDraftConfig(null);
    let downloadError = false;
    for (let i = 0; i < downloadFormats.length; i += 1) {
      if (i > 0) await new Promise((resolve) => window.setTimeout(resolve, 150));
      try {
        await downloadRun(created, downloadFormats[i]);
      } catch {
        downloadError = true;
      }
    }
    setFeedback(
      downloadError
        ? { tone: 'crit', text: t('accountingExport.details.downloadError') }
        : {
            tone: 'ok',
            text: t('accountingExport.runConfirm.startedMsg', {
              ref: created.reference,
              count: created.recordCount ?? 0,
            }),
          },
    );
  }

  async function handleSaveMapping(input: AccountMappingInput, editingId?: string) {
    const saved = await saveMapping(input, editingId);
    setFeedback({
      tone: 'ok',
      text: editingId
        ? t('accountingExport.mapping.updatedMsg', { code: saved.accountCode })
        : t('accountingExport.mapping.createdMsg', { code: saved.accountCode }),
    });
  }

  async function handleConfirmToggleMapping(reason: string) {
    if (!togglingMapping) return;
    const updated = await toggleMapping(togglingMapping.id, reason);
    setFeedback({
      tone: 'ok',
      text: updated.active
        ? t('accountingExport.mapping.reactivatedMsg', { code: updated.accountCode })
        : t('accountingExport.mapping.deactivatedMsg', { code: updated.accountCode }),
    });
  }

  async function handleRetryRun(runId: string, idempotencyKey: string) {
    const retried = await retryRun(runId, idempotencyKey);
    setPopup({ type: 'run-details', runId: retried.id });
    setFeedback({
      tone: 'ok',
      text: t('accountingExport.details.retriedMsg', { ref: retried.reference, count: retried.recordCount ?? 0 }),
    });
  }

  async function handleApproveRun(runId: string, note: string) {
    const approved = await approveRun(runId, note);
    setFeedback({ tone: 'ok', text: t('accountingExport.details.approvedMsg', { ref: approved.reference }) });
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('accountingExport.breadcrumbModule') },
          { label: t('accountingExport.breadcrumbPage') },
        ]}
        title={t('accountingExport.title')}
        actions={
          canEdit || canCreate ? (
            <>
              {canEdit && (
                <Button
                  variant="secondary"
                  loading={busyAction === 'test'}
                  disabled={loading || !activeConfig}
                  onClick={handleTestConnection}
                >
                  {t('accountingExport.testConnection')}
                </Button>
              )}
              {canCreate && (
                <Button
                  variant="primary"
                  loading={busyAction === 'run'}
                  disabled={loading || !activeConfig || activeMappingCount === 0}
                  onClick={handleOpenRunConfirm}
                >
                  {t('accountingExport.runExport')}
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      <AccountingExportBanners
        loading={loading}
        error={error}
        feedback={feedback}
        canCreate={canCreate}
        canEdit={canEdit}
        canApprove={canApprove}
        activeMappingCount={activeMappingCount}
        latestRun={latestRun}
        pendingApprovalCount={pendingApprovalCount}
        onReload={reload}
        onInspectRun={(runId) => setPopup({ type: 'run-details', runId })}
      />

      {loading && <AccountingExportSkeleton />}

      {!loading && workspace && activeConfig && (
        <div className={styles.workspaceGrid}>
          <div className={styles.mainColumn}>
            <ConnectionCard
              config={activeConfig}
              canEdit={canEdit}
              isDirty={dirty}
              saving={busyAction === 'save-config'}
              errors={configErrors}
              testResult={testResult}
              onChange={handleConfigChange}
              onReset={() => {
                setDraftConfig(null);
                setConfigErrors({});
              }}
              onSave={handleSaveConfig}
            />

            <AccountMappingCard
              mappings={workspace.mappings}
              canCreate={canCreate}
              canEdit={canEdit}
              onAdd={() => setPopup({ type: 'mapping-form' })}
              onEdit={(mapping) => setPopup({ type: 'mapping-form', mappingId: mapping.id })}
              onToggleStatus={(mapping) => setPopup({ type: 'mapping-toggle', mappingId: mapping.id })}
            />
          </div>

          <div className={styles.sideColumn}>
            <ExportHistoryCard
              runs={workspace.runs}
              onSelectRun={(runId) => setPopup({ type: 'run-details', runId })}
            />
          </div>
        </div>
      )}

      <RunExportConfirmDialog
        open={popup.type === 'run-confirm'}
        config={activeConfig}
        activeMappingCount={activeMappingCount}
        overlap={overlap}
        onClose={() => setPopup({ type: 'none' })}
        onConfirm={handleConfirmRun}
      />

      <AccountMappingDialog
        open={popup.type === 'mapping-form'}
        mapping={editingMapping}
        existingMappings={workspace?.mappings ?? []}
        onClose={() => setPopup({ type: 'none' })}
        onSave={handleSaveMapping}
      />

      <ConfirmDialog
        open={popup.type === 'mapping-toggle' && Boolean(togglingMapping)}
        onClose={() => setPopup({ type: 'none' })}
        title={
          togglingMapping
            ? togglingMapping.active
              ? t('accountingExport.mapping.deactivateTitle', {
                  item: togglingMapping.systemItem,
                  code: togglingMapping.accountCode,
                })
              : t('accountingExport.mapping.reactivateTitle', {
                  item: togglingMapping.systemItem,
                  code: togglingMapping.accountCode,
                })
            : ''
        }
        description={
          togglingMapping?.active
            ? t('accountingExport.mapping.deactivateDesc')
            : t('accountingExport.mapping.reactivateDesc')
        }
        confirmLabel={
          togglingMapping?.active
            ? t('accountingExport.mapping.deactivateAction')
            : t('accountingExport.mapping.reactivateAction')
        }
        tone={togglingMapping?.active ? 'danger' : 'primary'}
        reason={{
          label: t('accountingExport.mapping.reasonLabel'),
          hint: t('accountingExport.mapping.reasonHint'),
          required: true,
        }}
        onConfirm={handleConfirmToggleMapping}
      />

      <ExportRunDetailsDialog
        run={selectedRun}
        currentUserId={currentUserId}
        canRetry={canCreate}
        canApprove={canApprove}
        busy={busyAction === 'retry' || busyAction === 'approve'}
        onClose={() => setPopup({ type: 'none' })}
        onDownload={downloadRun}
        onRetry={handleRetryRun}
        onApprove={handleApproveRun}
      />
    </div>
  );
}
