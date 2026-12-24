'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';
import { USE_MOCK_API } from '@/shared/lib/api-client';

import type { MovementField, StockLocation, StockMovementFormValues, StockRecord, ValidationErrors } from '../types';
import {
  formatQuantity,
  formatVolume,
  getAvailableQuantity,
  getAvailableVolume,
  hasErrors,
} from '../utils/stock-helpers';

import { describedBy, StockField } from './StockField';
import { findRecordByCode, StockItemPicker } from './StockItemPicker';
import styles from '../styles/stock-overview.module.css';

const FORM_ID = 'stock-movement-form';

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
  const t = useT();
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
      setErrors(itemText.trim() && !record ? { ...result, itemId: t('stockOverview.picker.chooseFromList') } : result);
    }
  }

  const itemError = errors.itemId ?? (itemText.trim() && !record ? t('stockOverview.picker.chooseFromList') : undefined);

  const qtyHint = record ? t('stockOverview.movementModal.availableQty', { qty: formatQuantity(getAvailableQuantity(record)) }) : undefined;
  const volHint = record ? t('stockOverview.movementModal.availableVol', { volume: formatVolume(getAvailableVolume(record)) }) : undefined;

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      bodyTone="sections"
      eyebrow={t('stockOverview.movementModal.eyebrow')}
      title={t('stockOverview.movementModal.title')}
      description={t('stockOverview.movementModal.description')}
      closeLabel={t('stockOverview.movementModal.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('stockOverview.movementModal.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID}>
          {t('stockOverview.movementModal.submit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} noValidate className={styles.dialogForm}>
        <FormSection
          number="01"
          title={t('stockOverview.movementModal.section1Title')}
          description={t('stockOverview.movementModal.section1Description')}
        >
          <FullWidth>
            <StockItemPicker
              id="movement-item"
              records={records}
              locations={locations}
              value={itemText}
              onChange={handleItemChange}
              error={itemError}
              autoFocus={!initialRecord}
            />
          </FullWidth>

          <StockField id="movement-source" label={t('stockOverview.movementModal.sourceLocation')}>
            <input
              id="movement-source"
              className={`${styles.control} ${styles.controlReadOnly}`}
              value={source?.name ?? ''}
              placeholder={t('stockOverview.movementModal.selectItemFirst')}
              readOnly
            />
          </StockField>

          <StockField id="movement-destination" label={t('stockOverview.movementModal.destinationLocation')} error={errors.destinationLocationId}>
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
              <option value="">{t('stockOverview.movementModal.selectDestination')}</option>
              {destinations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </StockField>
        </FormSection>

        <FormSection
          number="02"
          title={t('stockOverview.movementModal.section2Title')}
          description={t('stockOverview.movementModal.section2Description')}
        >
          {record?.quantity !== 0 && (
            <StockField id="movement-quantity" label={t('stockOverview.movementModal.quantityToMove')} error={errors.quantity} hint={qtyHint}>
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
          )}

          <StockField id="movement-volume" label={t('stockOverview.movementModal.volume')} error={errors.volume} hint={volHint}>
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

          <FullWidth>
            <StockField id="movement-remarks" label={t('stockOverview.movementModal.movementRemarks')} error={errors.remarks}>
              <textarea
                id="movement-remarks"
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                value={remarks}
                placeholder={t('stockOverview.movementModal.remarksPlaceholder')}
                onChange={(event) => {
                  setRemarks(event.target.value);
                  clear('remarks');
                }}
                {...describedBy('movement-remarks', errors.remarks)}
              />
            </StockField>
          </FullWidth>
        </FormSection>

        {USE_MOCK_API && <p className={styles.mockNote}>{t('stockOverview.movementModal.demoNote')}</p>}
      </form>
    </Dialog>
  );
}
