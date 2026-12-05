'use client';

import { useRef, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountingConnectionConfig } from '../types/accounting-export.types';
import styles from './AccountingExportPage.module.css';
import { buildConfigFingerprint, createIdempotencyKey, formatPeriodRange, type OverlapSummary } from './status';

export interface RunExportConfirmDialogProps {
  open: boolean;
  config: AccountingConnectionConfig | null;
  activeMappingCount: number;
  overlap: OverlapSummary;
  onClose: () => void;
  onConfirm: (idempotencyKey: string) => Promise<void>;
}

export function RunExportConfirmDialog({
  open,
  config,
  activeMappingCount,
  overlap,
  onClose,
  onConfirm,
}: RunExportConfirmDialogProps) {
  const t = useT();
  const idempotencyKeyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAcknowledged(false);
      setFailed(false);
    }
  }

  const hasOverlap = overlap.runs.length > 0;
  const overlapRefs = overlap.runs
    .slice(0, 3)
    .map((r) => r.reference)
    .join(', ');
  const overlapScopes = overlap.scopes.map((s) => t(`accountingExport.scopes.${s}`)).join(', ');

  function handleClose() {
    if (busy) return;
    idempotencyKeyRef.current = null;
    onClose();
  }

  async function handleConfirm() {
    if (!config || busy || (hasOverlap && !acknowledged)) return;
    setBusy(true);
    setFailed(false);
    const fingerprint = buildConfigFingerprint(config);
    if (!idempotencyKeyRef.current || idempotencyKeyRef.current.fingerprint !== fingerprint) {
      idempotencyKeyRef.current = { fingerprint, key: createIdempotencyKey() };
    }
    try {
      await onConfirm(idempotencyKeyRef.current.key);
      idempotencyKeyRef.current = null;
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      size="md"
      eyebrow={t('accountingExport.eyebrow')}
      title={t('accountingExport.runConfirm.title')}
      description={t('accountingExport.runConfirm.description')}
      closeLabel={t('accountingExport.details.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" disabled={busy} onClick={handleClose}>
          {t('accountingExport.mapping.cancel')}
        </Button>
      }
      footer={
        <Button loading={busy} disabled={!config || (hasOverlap && !acknowledged)} onClick={handleConfirm}>
          {t('accountingExport.runConfirm.confirm')}
        </Button>
      }
    >
      {config && (
        <div className={styles.dialogStack}>
          {failed && <Callout tone="crit">{t('accountingExport.details.actionError')}</Callout>}

          {hasOverlap && (
            <Callout tone="warn" title={t('accountingExport.runConfirm.overlapTitle')}>
              {t('accountingExport.runConfirm.overlapWarning', { refs: overlapRefs, scopes: overlapScopes })}
            </Callout>
          )}

          <dl className={styles.confirmSummary}>
            <div>
              <dt>{t('accountingExport.connection.system')}</dt>
              <dd>
                {t(`accountingExport.systems.${config.system}`)} · {t(`accountingExport.modes.${config.mode}`)}
              </dd>
            </div>
            <div>
              <dt>{t('accountingExport.connection.period')}</dt>
              <dd className={styles.tabularNum}>{formatPeriodRange(config.periodStart, config.periodEnd)}</dd>
            </div>
            <div>
              <dt>{t('accountingExport.connection.exportScopes')}</dt>
              <dd>{config.scopes.map((s) => t(`accountingExport.scopes.${s}`)).join(', ')}</dd>
            </div>
            <div>
              <dt>{t('accountingExport.runConfirm.activeMappings')}</dt>
              <dd className={styles.tabularNum}>{activeMappingCount}</dd>
            </div>
          </dl>

          {hasOverlap && (
            <Checkbox
              label={t('accountingExport.runConfirm.overlapAcknowledge')}
              checked={acknowledged}
              disabled={busy}
              onChange={(e) => setAcknowledged(e.target.checked)}
            />
          )}
        </div>
      )}
    </Dialog>
  );
}