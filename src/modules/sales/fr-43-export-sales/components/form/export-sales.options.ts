/** FR-43 Export Sales - form dropdown options and small input helpers. */
import type { KeyboardEvent } from 'react';

import type { ExportCurrency } from '../../types/export-sales.types';

/** TODO: load master data options from FR-57 endpoints when ready. */
export const DESTINATION_OPTIONS = [
  'Sweden',
  'UAE',
  'UK',
  'Germany',
  'Australia',
  'Norway',
  'United States',
  'Japan',
  'India',
].map((country) => ({ value: country, label: country }));

export const INCOTERM_OPTIONS = [
  'FOB Colombo',
  'CIF Jebel Ali',
  'CIF Hamburg',
  'CIF Felixstowe',
  'CFR Sydney',
  'EXW Mill Yard',
].map((term) => ({ value: term, label: term }));

export const CONTAINER_OPTIONS = ['1 × 20 ft', '2 × 20 ft', '1 × 40 ft', '2 × 40 ft', 'LCL Consolidation'].map((c) => ({
  value: c,
  label: c,
}));

export const SPECIES_GRADE_OPTIONS = ['Teak A', 'Teak B', 'Mahogany A', 'Mahogany B', 'Jack A', 'Nedun A'].map((s) => ({
  value: s,
  label: s,
}));

export const CURRENCY_OPTIONS: { value: ExportCurrency; label: string }[] = [
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'GBP', label: 'GBP' },
  { value: 'AUD', label: 'AUD' },
  { value: 'LKR', label: 'LKR' },
];

export function blockInvalidNumericKey(e: KeyboardEvent<HTMLInputElement>): void {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
}

export function toDateInput(value: string | undefined, fallback = ''): string {
  return value ? value.slice(0, 10) : fallback;
}
