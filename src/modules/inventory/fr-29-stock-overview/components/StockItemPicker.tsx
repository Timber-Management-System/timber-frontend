import type { StockLocation, StockRecord } from '../types';
import { formatStockType } from '../utils/stock-helpers';

import { describedBy, StockField } from './StockField';
import styles from '../styles/stock-overview.module.css';

export interface StockItemPickerProps {
  id: string;
  records: StockRecord[];
  locations: StockLocation[];
  /** Text in the box (an item code, or what the user is typing). */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
}

/** Finds the record whose item code equals the typed text (case-insensitive). */
export function findRecordByCode(records: StockRecord[], text: string): StockRecord | undefined {
  const code = text.trim().toLowerCase();
  return code ? records.find((record) => record.itemCode.toLowerCase() === code) : undefined;
}

/** Searchable item field: type to filter the browser's suggestion list, pick a code. */
export function StockItemPicker({ id, records, locations, value, onChange, error, autoFocus }: StockItemPickerProps) {
  const listId = `${id}-options`;
  const locationName = new Map(locations.map((location) => [location.id, location.name]));
  return (
    <StockField id={id} label="Inventory item" error={error}>
      <input
        id={id}
        className={styles.control}
        list={listId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Select item code"
        autoComplete="off"
        spellCheck={false}
        data-autofocus={autoFocus ? '' : undefined}
        {...describedBy(id, error)}
      />
      <datalist id={listId}>
        {records.map((record) => (
          <option key={record.id} value={record.itemCode}>
            {`${formatStockType(record.type)} · ${record.species} · ${locationName.get(record.locationId) ?? ''}`}
          </option>
        ))}
      </datalist>
    </StockField>
  );
}
