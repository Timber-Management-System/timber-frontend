'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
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

import { StockDialog } from './StockDialog';
import { StockIcon } from './StockIcons';
import { describedBy, StockField } from './StockField';
import { findRecordByCode, StockItemPicker } from './StockItemPicker';
import styles from '../styles/stock-overview.module.css';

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
    <StockDialog variant="modal" labelledBy="adjustment-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className={styles.modalForm}>
        <header className={styles.modalHead}>
          <div>
            <p className={styles.eyebrow}>Inventory control</p>
            <h2 id="adjustment-title" className={styles.modalTitle}>
              New Stock Adjustment
            </h2>
            <p className={styles.drawerSub}>Changes are recorded in the item audit history.</p>
          </div>
          <Button variant="secondary" size="sm" iconOnly aria-label="Close" onClick={onClose}>
            <StockIcon name="close" />
          </Button>
        </header>

        <div className={styles.modalBody}>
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

          <div className={styles.fieldRow}>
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
          </div>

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

          <p className={styles.notice} role="note">
            <Icon name="info" size={16} />
            <span>{APPROVAL_NOTICE}</span>
          </p>
        </div>

        <footer className={styles.modalFoot}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Submit for Approval</Button>
        </footer>
      </form>
    </StockDialog>
  );
}
