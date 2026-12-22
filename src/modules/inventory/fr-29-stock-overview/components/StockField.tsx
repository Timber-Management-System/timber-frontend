import type { ReactNode } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import styles from '../styles/stock-overview.module.css';

export interface StockFieldProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

/** Label + control + hint/error text used by both forms. */
export function StockField({ id, label, error, hint, children }: StockFieldProps) {
  const t = useT();
  const fixedErrorKeys: Record<string, string> = {
    'Select an inventory item.': 'selectInventoryItem',
    'Select a destination location.': 'selectDestination',
    'Select a registered storage location.': 'selectRegisteredLocation',
    'Destination must be different from the source location.': 'destinationDifferent',
    'Enter a whole number greater than 0.': 'quantityGreaterThanZero',
    'Enter a volume greater than 0.': 'volumeGreaterThanZero',
    'Add a clear reason for this movement.': 'movementReason',
    'Select an adjustment type.': 'selectAdjustmentType',
    'Enter a whole number other than 0 (negative reduces stock).': 'quantityNotZero',
    'Enter a volume other than 0 (negative reduces stock).': 'volumeNotZero',
    'Quantity and volume must both increase or both decrease stock.': 'sameDirection',
    'A write-off must reduce stock (use a negative number).': 'writeOffNegative',
    'Found stock must increase stock (use a positive number).': 'foundStockPositive',
    'Add a clear reason for this adjustment.': 'adjustmentReason',
  };
  let displayError = error;
  if (error && fixedErrorKeys[error]) displayError = t(`stockOverview.validation.${fixedErrorKeys[error]}`);
  else if (error) {
    const dynamic: [RegExp, string, string][] = [
      [/^Only (.+) available \(reserved stock cannot be moved\)\.$/, 'quantityAvailableOnly', 'qty'],
      [/^Moving all available pieces requires moving all available volume \((.+)\)\.$/, 'moveAllVolume', 'volume'],
      [/^Moving all available volume requires moving all available pieces \((.+)\)\.$/, 'moveAllPieces', 'qty'],
      [/^Stock cannot fall below the reserved quantity \((.+)\)\.$/, 'belowReservedQty', 'qty'],
      [/^Volume cannot fall below the reserved volume \((.+)\)\.$/, 'belowReservedVol', 'volume'],
    ];
    for (const [pattern, key, param] of dynamic) {
      const match = pattern.exec(error);
      if (match) {
        const localizedKey = key === 'quantityAvailableOnly' && id.includes('volume') ? 'volumeAvailableOnly' : key;
        const parameter = localizedKey === 'volumeAvailableOnly' ? 'volume' : param;
        displayError = t(`stockOverview.validation.${localizedKey}`, { [parameter]: match[1] });
        break;
      }
    }
  }
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className={styles.fieldHint}>
          {hint}
        </p>
      )}
      {displayError && (
        <p id={`${id}-error`} className={styles.fieldError} role="alert">
          {displayError}
        </p>
      )}
    </div>
  );
}

/** aria props that connect a control to its hint/error text. */
export function describedBy(
  id: string,
  error?: string,
  hint?: string,
): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  if (error) return { 'aria-invalid': true, 'aria-describedby': `${id}-error` };
  if (hint) return { 'aria-describedby': `${id}-hint` };
  return {};
}
