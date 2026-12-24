'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type {
  AdjustmentField,
  StockAdjustmentFormValues,
  StockAdjustmentType,
  StockLocation,
  StockRecord,
  ValidationErrors,
} from '../types';
import {
  ADJUSTMENT_TYPES,
  formatQuantity,
  formatVolume,
  hasErrors,
} from '../utils/stock-helpers';

import { describedBy, StockField } from './StockField';
import { findRecordByCode, StockItemPicker } from './StockItemPicker';
import styles from '../styles/stock-overview.module.css';

const FORM_ID = 'stock-adjustment-form';

export interface StockAdjustmentModalProps {
  records: StockRecord[];
  locations: StockLocation[];
  initialItemId: string;
  onClose: () => void;
  /** Returns validation errors; an empty object means the request was queued for approval. */
  onSubmit: (values: StockAdjustmentFormValues) => ValidationErrors<AdjustmentField>;
}

export const APPROVAL_NOTICE =
  'This adjustment will be submitted for supervisor approval. Stock values will not change until approved.';

export function StockAdjustmentModal({
  records,
  locations,
  initialItemId,
  onClose,
  onSubmit,
}: StockAdjustmentModalProps) {
  const t = useT();
  const initialRecord = records.find((record) => record.id === initialItemId);
  const [itemText, setItemText] = useState(initialRecord?.itemCode ?? '');
  const [type, setType] = useState<StockAdjustmentType>('COUNT_CORRECTION');
  const [quantity, setQuantity] = useState('');
  const [volume, setVolume] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<ValidationErrors<AdjustmentField>>({});

  const record = findRecordByCode(records, itemText);

  function clear(field: AdjustmentField) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = onSubmit({ itemId: record?.id ?? '', type, quantity, volume, reason });
    if (hasErrors(result)) {
      setErrors(itemText.trim() && !record ? { ...result, itemId: t('stockOverview.picker.chooseFromList') } : result);
    }
  }

  const itemError = errors.itemId ?? (itemText.trim() && !record ? t('stockOverview.picker.chooseFromList') : undefined);
  const currentHint = record
    ? t('stockOverview.adjustmentModal.currentHint', { qty: formatQuantity(record.quantity), volume: formatVolume(record.volume) })
    : t('stockOverview.adjustmentModal.minusHint');

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      bodyTone="sections"
      eyebrow={t('stockOverview.adjustmentModal.eyebrow')}
      title={t('stockOverview.adjustmentModal.title')}
      description={t('stockOverview.adjustmentModal.description')}
      closeLabel={t('stockOverview.adjustmentModal.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('stockOverview.adjustmentModal.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID}>
          {t('stockOverview.adjustmentModal.submit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className={styles.dialogForm}>
        <FormSection
          number="01"
          title={t('stockOverview.adjustmentModal.section1Title')}
          description={t('stockOverview.adjustmentModal.section1Description')}
        >
          <FullWidth>
            <StockItemPicker
              id="adjustment-item"
              records={records}
              locations={locations}
              value={itemText}
              onChange={(text) => {
                setItemText(text);
                setErrors({});
              }}
              error={itemError}
              autoFocus={!initialRecord}
            />
          </FullWidth>

          <FullWidth>
            <StockField id="adjustment-type" label={t('stockOverview.adjustmentModal.adjustmentType')} error={errors.type}>
              <select
                id="adjustment-type"
                className={styles.control}
                value={type}
                onChange={(event) => {
                  setType(event.target.value as StockAdjustmentType);
                  clear('type');
                  clear('quantity');
                }}
                data-autofocus={initialRecord ? '' : undefined}
                {...describedBy('adjustment-type', errors.type)}
              >
                {ADJUSTMENT_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {t(`stockOverview.adjustmentType.${option}`)}
                  </option>
                ))}
              </select>
            </StockField>
          </FullWidth>
        </FormSection>

        <FormSection
          number="02"
          title={t('stockOverview.adjustmentModal.section2Title')}
          description={t('stockOverview.adjustmentModal.section2Description')}
        >
          {record?.quantity !== 0 && (
            <StockField id="adjustment-quantity" label={t('stockOverview.adjustmentModal.adjustmentQuantity')} error={errors.quantity} hint={currentHint}>
              <input
                id="adjustment-quantity"
                className={styles.control}
                inputMode="numeric"
                value={quantity}
                placeholder="0"
                onChange={(event) => {
                  setQuantity(event.target.value);
                  clear('quantity');
                  clear('volume');
                }}
                {...describedBy('adjustment-quantity', errors.quantity, currentHint)}
              />
            </StockField>
          )}

          <StockField id="adjustment-volume" label={t('stockOverview.adjustmentModal.volume')} error={errors.volume}>
            <input
              id="adjustment-volume"
              className={styles.control}
              inputMode="decimal"
              value={volume}
              placeholder="0.00"
              onChange={(event) => {
                setVolume(event.target.value);
                clear('volume');
              }}
              {...describedBy('adjustment-volume', errors.volume)}
            />
          </StockField>

          <FullWidth>
            <StockField id="adjustment-reason" label={t('stockOverview.adjustmentModal.reason')} error={errors.reason}>
              <textarea
                id="adjustment-reason"
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                value={reason}
                placeholder={t('stockOverview.adjustmentModal.reasonPlaceholder')}
                onChange={(event) => {
                  setReason(event.target.value);
                  clear('reason');
                }}
                {...describedBy('adjustment-reason', errors.reason)}
              />
            </StockField>
          </FullWidth>
        </FormSection>

        <p className={styles.notice} role="note">
          <Icon name="info" size={16} />
          <span>{t('stockOverview.adjustmentModal.approvalNotice')}</span>
        </p>
      </form>
    </Dialog>
  );
}
