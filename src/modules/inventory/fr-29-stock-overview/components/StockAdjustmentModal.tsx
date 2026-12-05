'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';

import type {
  AdjustmentField,
  StockAdjustmentFormValues,
  StockAdjustmentType,
  StockLocation,
  StockRecord,
  ValidationErrors,
} from '../types';
import {
  ADJUSTMENT_TYPE_LABELS,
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
      setErrors(itemText.trim() && !record ? { ...result, itemId: 'Choose an item code from the list.' } : result);
    }
  }

  const itemError = errors.itemId ?? (itemText.trim() && !record ? 'Choose an item code from the list.' : undefined);
  const currentHint = record
    ? `Current stock: ${formatQuantity(record.quantity)} pcs · ${formatVolume(record.volume)}. Use a minus sign to reduce.`
    : 'Use a minus sign to reduce stock, e.g. -2.';

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      bodyTone="sections"
      eyebrow="Inventory control"
      title="New Stock Adjustment"
      description="Changes are recorded in the item audit history."
      closeLabel="Close"
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID}>
          Submit for Approval
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className={styles.dialogForm}>
        <FormSection
          number="01"
          title="Adjustment details"
          description="Select the inventory item and the adjustment category."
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
            <StockField id="adjustment-type" label="Adjustment type" error={errors.type}>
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
                    {ADJUSTMENT_TYPE_LABELS[option]}
                  </option>
                ))}
              </select>
            </StockField>
          </FullWidth>
        </FormSection>

        <FormSection
          number="02"
          title="Quantities and reason"
          description="Enter the change to apply and explain why it is needed."
        >
          <StockField id="adjustment-quantity" label="Adjustment quantity" error={errors.quantity} hint={currentHint}>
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

          <StockField id="adjustment-volume" label="Volume (m³)" error={errors.volume}>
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
            <StockField id="adjustment-reason" label="Reason for adjustment" error={errors.reason}>
              <textarea
                id="adjustment-reason"
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                value={reason}
                placeholder="Add a clear reason for this transaction..."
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
          <span>{APPROVAL_NOTICE}</span>
        </p>
      </form>
    </Dialog>
  );
}
