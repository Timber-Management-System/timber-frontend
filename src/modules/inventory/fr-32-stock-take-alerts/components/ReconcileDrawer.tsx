'use client';

import React, { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { validateReconciliation } from '../schemas/reconciliation.schema';
import type { ReconciliationPayload, StockTakeRecord } from '../types/stockTake.types';
import styles from './StockTakeAlertsView.module.css';

interface ReconcileDrawerProps {
  record: StockTakeRecord | null;
  canApprove: boolean;
  onClose: () => void;
  onApprove: (record: StockTakeRecord, payload: ReconciliationPayload) => Promise<unknown>;
  onRequestReject: (record: StockTakeRecord) => void;
}

export function ReconcileDrawer({
  record,
  canApprove,
  onClose,
  onApprove,
  onRequestReject,
}: ReconcileDrawerProps) {
  const t = useT();
  const formId = useId();
  const [adjustmentType, setAdjustmentType] =
    useState<ReconciliationPayload['adjustmentType']>('WRITE_OFF_SHRINKAGE');
  const [reasonCode, setReasonCode] = useState('Trimming loss / moisture shrinkage');
  const [auditNoteState, setAuditNoteState] = useState<{
    recordId: string;
    value: string;
  } | null>(null);
  const [notifyOnLowStock, setNotifyOnLowStock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<{
    recordId: string;
    value: string;
  } | null>(null);

  const auditNote =
    auditNoteState?.recordId === record?.id
      ? auditNoteState?.value ?? ''
      : record
        ? record.decisionReason ??
          `Physical recount verified at ${record.location}. ${Math.abs(record.varianceM3).toFixed(2)} m³ variance logged.`
        : '';
  const errorKey = errorState?.recordId === record?.id ? errorState?.value ?? null : null;

  if (!record) return null;

  function setErrorKey(value: string | null) {
    setErrorState(value ? { recordId: record?.id ?? '', value } : null);
  }

  const isBelowThreshold = record.physicalVolumeM3 < record.minThresholdM3;
  const hasRecountNote =
    record.status === 'PENDING_APPROVAL' && Boolean(record.decisionReason?.trim());
  const canDecide =
    canApprove && (record.status === 'VARIANCE' || record.status === 'PENDING_APPROVAL');

  const adjustmentOptions = [
    { value: 'WRITE_OFF_SHRINKAGE', label: t('stockTake.dialog.adjWriteOff') },
    { value: 'COUNT_CORRECTION', label: t('stockTake.dialog.adjRecount') },
    { value: 'DAMAGE_SCRAP', label: t('stockTake.dialog.adjDamage') },
  ];

  const reasonOptions = [
    {
      value: 'Trimming loss / moisture shrinkage',
      label: t('stockTake.dialog.reasonTrimming'),
    },
    {
      value: 'Misplaced stack relocated',
      label: t('stockTake.dialog.reasonRelocated'),
    },
    {
      value: 'Measurement unit rounding',
      label: t('stockTake.dialog.reasonRounding'),
    },
  ];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!record) return;

    const payload: ReconciliationPayload = {
      recordId: record.id,
      adjustmentType,
      reasonCode,
      auditNote,
      notifyOnLowStock,
    };

    const validation = validateReconciliation(record, payload);
    if (!validation.valid) {
      setErrorKey(Object.values(validation.errors)[0]);
      return;
    }

    setErrorKey(null);
    setSubmitting(true);
    try {
      await onApprove(record, payload);
      onClose();
    } catch {
      setErrorKey('common.saveError');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={Boolean(record)}
      onClose={onClose}
      size="md"
      eyebrow={t('stockTake.dialog.eyebrow')}
      title={
        canDecide
          ? t('stockTake.dialog.reconcileTitle')
          : t('stockTake.dialog.viewTitle')
      }
      description={t('stockTake.dialog.metaSubtitle', {
        recordId: record.id,
        sessionId: record.sessionId,
      })}
      closeLabel={t('common.close')}
      dismissible={!submitting}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={submitting}>
          {t('common.close')}
        </Button>
      }
      footer={
        canDecide ? (
          <>
            <Button
              variant="danger"
              disabled={submitting}
              onClick={() => onRequestReject(record)}
            >
              {t('stockTake.dialog.rejectBtn')}
            </Button>
            <Button type="submit" form={formId} loading={submitting}>
              {t('stockTake.dialog.approveBtn')}
            </Button>
          </>
        ) : undefined
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.dialogForm}>
        {hasRecountNote && (
          <Callout tone="warn">
            <strong>Recount Note / Last Reason:</strong> {record.decisionReason}
          </Callout>
        )}

        <dl className={styles.kvList}>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.itemCode')}</dt>
            <dd className={styles.kvValue}>
              <span className={styles.monoCode}>{record.itemCode}</span> ({record.speciesAndSize},{' '}
              {record.grade})
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.location')}</dt>
            <dd className={styles.kvValue}>{record.location}</dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.countedBy')}</dt>
            <dd className={styles.kvValue}>
              {record.countedBy} • {record.countedAt}
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.systemStock')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {record.systemVolumeM3.toFixed(2)} m³
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.physicalCount')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {record.physicalVolumeM3.toFixed(2)} m³
            </dd>
          </div>
          <div className={styles.kvRow}>
            <dt className={styles.kvLabel}>{t('stockTake.field.variance')}</dt>
            <dd className={`${styles.kvValue} ${styles.monoCode}`}>
              {record.varianceM3.toFixed(2)} m³ ({record.variancePercent.toFixed(2)}%)
            </dd>
          </div>
        </dl>

        {canDecide && (
          <>
            <h3 className={styles.sectionHeading}>
              {t('stockTake.dialog.adjustmentDetails')}
            </h3>

            <SelectField
              label={t('stockTake.dialog.adjustmentType')}
              options={adjustmentOptions}
              value={adjustmentType}
              onChange={(e) =>
                setAdjustmentType(
                  e.target.value as ReconciliationPayload['adjustmentType']
                )
              }
            />

            <SelectField
              label={t('stockTake.dialog.reasonCode')}
              options={reasonOptions}
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
            />

            <TextField
              label={t('stockTake.dialog.auditNote')}
              value={auditNote}
              onChange={(e) => {
                setAuditNoteState({ recordId: record.id, value: e.target.value });
                if (errorKey) setErrorKey(null);
              }}
              error={errorKey ? t(errorKey) : undefined}
              required
            />
          </>
        )}

        <div className={styles.thresholdBox}>
          <strong>{t('stockTake.dialog.thresholdTitle')}</strong>
          <span>
            {t('stockTake.dialog.thresholdSummary', {
              min: record.minThresholdM3.toFixed(2),
              balance: record.physicalVolumeM3.toFixed(2),
              state: isBelowThreshold ? 'LOW STOCK' : 'OK',
            })}
          </span>
          {canDecide && (
            <Checkbox
              label={t('stockTake.dialog.notifyLowStock')}
              checked={notifyOnLowStock}
              onChange={(e) => setNotifyOnLowStock(e.target.checked)}
            />
          )}
        </div>

        <div className={styles.approvalNote}>
          <strong>{t('stockTake.dialog.approvalStatus')}</strong>
          <div>{t('stockTake.dialog.auditTrailNote')}</div>
        </div>

        {errorKey && <Callout tone="crit">{t(errorKey)}</Callout>}
      </form>
    </Dialog>
  );
}