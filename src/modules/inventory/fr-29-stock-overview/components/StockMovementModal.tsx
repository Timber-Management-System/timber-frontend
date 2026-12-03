'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';

import type { MovementField, StockLocation, StockMovementFormValues, StockRecord, ValidationErrors } from '../types';
import {
  formatQuantity,
  formatVolume,
  getAvailableQuantity,
  getAvailableVolume,
  hasErrors,
} from '../utils/stock-helpers';

import { StockDialog } from './StockDialog';
import { StockIcon } from './StockIcons';
import { describedBy, StockField } from './StockField';
import { findRecordByCode, StockItemPicker } from './StockItemPicker';
import styles from '../styles/stock-overview.module.css';

export interface StockMovementModalProps {
  records: StockRecord[];
  locations: StockLocation[];
  /** Item to preselect (set when opened from the details drawer). */
  initialItemId: string;
  onClose: () => void;
  /** Returns the validation errors; an empty object means the movement was recorded. */
  onSubmit: (values: StockMovementFormValues) => ValidationErrors<MovementField>;
}

export function StockMovementModal({ records, locations, initialItemId, onClose, onSubmit }: StockMovementModalProps) {
  const initialRecord = records.find((record) => record.id === initialItemId);
  const [itemText, setItemText] = useState(initialRecord?.itemCode ?? '');
  const [destinationLocationId, setDestination] = useState('');
  const [quantity, setQuantity] = useState('');
  const [volume, setVolume] = useState('');
  const [remarks, setRemarks] = useState('');
  const [errors, setErrors] = useState<ValidationErrors<MovementField>>({});

  const record = findRecordByCode(records, itemText);
  const source = locations.find((location) => location.id === record?.locationId);
  const destinations = locations.filter((location) => location.id !== record?.locationId);

  const values = (): StockMovementFormValues => ({
    itemId: record?.id ?? '',
    destinationLocationId,
    quantity,
    volume,
    remarks,
  });

  function handleItemChange(text: string) {
    setItemText(text);
    setDestination('');
    setErrors({});
  }

  function clear(field: MovementField) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = onSubmit(values());
    if (hasErrors(result)) {
      setErrors(itemText.trim() && !record ? { ...result, itemId: 'Choose an item code from the list.' } : result);
    }
  }

  const itemError = errors.itemId ?? (itemText.trim() && !record ? 'Choose an item code from the list.' : undefined);

  const qtyHint = record ? `Available: ${formatQuantity(getAvailableQuantity(record))} pcs` : undefined;
  const volHint = record ? `Available: ${formatVolume(getAvailableVolume(record))}` : undefined;

  return (
    <StockDialog variant="modal" labelledBy="movement-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className={styles.modalForm}>
        <header className={styles.modalHead}>
          <div>
            <p className={styles.eyebrow}>Inventory control</p>
            <h2 id="movement-title" className={styles.modalTitle}>
              Record Stock Movement
            </h2>
            <p className={styles.drawerSub}>Transfer stock between registered storage locations.</p>
          </div>
          <Button variant="secondary" size="sm" iconOnly aria-label="Close" onClick={onClose}>
            <StockIcon name="close" />
          </Button>
        </header>

        <div className={styles.modalBody}>
          <StockItemPicker
            id="movement-item"
            records={records}
            locations={locations}
            value={itemText}
            onChange={handleItemChange}
            error={itemError}
            autoFocus={!initialRecord}
          />

          <div className={styles.fieldRow}>
            <StockField id="movement-source" label="Source location">
              <input
                id="movement-source"
                className={`${styles.control} ${styles.controlReadOnly}`}
                value={source?.name ?? ''}
                placeholder="Select an item first"
                readOnly
              />
            </StockField>
            <StockField id="movement-destination" label="Destination location" error={errors.destinationLocationId}>
              <select
                id="movement-destination"
                className={styles.control}
                value={destinationLocationId}
                onChange={(event) => {
                  setDestination(event.target.value);
                  clear('destinationLocationId');
                }}
                disabled={!record}
                data-autofocus={initialRecord ? '' : undefined}
                {...describedBy('movement-destination', errors.destinationLocationId)}
              >
                <option value="">Select destination</option>
                {destinations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </StockField>
          </div>

          <div className={styles.fieldRow}>
            <StockField id="movement-quantity" label="Quantity to move" error={errors.quantity} hint={qtyHint}>
              <input
                id="movement-quantity"
                className={styles.control}
                inputMode="numeric"
                value={quantity}
                placeholder="0"
                onChange={(event) => {
                  setQuantity(event.target.value);
                  clear('quantity');
                }}
                {...describedBy('movement-quantity', errors.quantity, qtyHint)}
              />
            </StockField>
            <StockField id="movement-volume" label="Volume (m³)" error={errors.volume} hint={volHint}>
              <input
                id="movement-volume"
                className={styles.control}
                inputMode="decimal"
                value={volume}
                placeholder="0.00"
                onChange={(event) => {
                  setVolume(event.target.value);
                  clear('volume');
                }}
                {...describedBy('movement-volume', errors.volume, volHint)}
              />
            </StockField>
          </div>

          <StockField id="movement-remarks" label="Movement remarks" error={errors.remarks}>
            <textarea
              id="movement-remarks"
              className={`${styles.control} ${styles.textarea}`}
              rows={3}
              value={remarks}
              placeholder="Add a clear reason for this transaction..."
              onChange={(event) => {
                setRemarks(event.target.value);
                clear('remarks');
              }}
              {...describedBy('movement-remarks', errors.remarks)}
            />
          </StockField>

          <p className={styles.mockNote}>
            Demo only: nothing is saved to a server. Reserved stock cannot be moved, and in this demo the whole record
            is relocated to the destination.
          </p>
        </div>

        <footer className={styles.modalFoot}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Record Movement</Button>
        </footer>
      </form>
    </StockDialog>
  );
}
