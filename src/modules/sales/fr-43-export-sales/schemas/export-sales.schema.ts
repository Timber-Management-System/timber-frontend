/**
 * FR-43 Export Sales - per-step form validation.
 *
 * Plain functions until a validation library is decided (docs/decisions/).
 * Error values are i18n keys (WR-08), not English strings: show them with t(error).
 */
import type { ExportSaleFormValues, ExportSaleInput } from '../types/export-sales.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
type Field = keyof ExportSaleFormValues;

export interface ValidateExportSaleOptions {
  /** Preserves an unchanged historical orderDate when editing an older record */
  originalOrderDate?: string;
  /** Preserves an unchanged ETD when editing an existing record. */
  originalEtd?: string;
  /** Draft saves keep ETD optional; final submit requires ETD . */
  isDraft?: boolean;
}

// Validation boundaries
export const NAME_MAX = 100;
export const NOTE_MAX = 500;
export const VOLUME_MIN = 0.01;
export const VOLUME_MAX = 10_000;
export const VALUE_MIN = 1;
export const VALUE_MAX = 100_000_000;

/** Unsigned decimal with up to 2 fractional digits (blocks pasted e/E/+/- and >2 decimals). */
const TWO_DECIMAL_RE = /^\d+(\.\d{1,2})?$/;

/**
 * Fields checked on each step of ExportSaleFormDialog.
 * Keep in the same order as the steps in the form.
 */
export const STEP_FIELDS: Field[][] = [
  ['orderDate', 'etd', 'customerName', 'destinationCountry', 'incoterm', 'container'],
  ['speciesGrade', 'currency', 'volumeM3', 'totalValue', 'note'],
  [],
];

/** A draft only needs a customer name so staff can save early and finish later. */
export const DRAFT_FIELDS: Field[] = ['customerName'];

/** Local YYYY-MM-DD date shifted by `days` (e.g. -7 for 7 days ago, 0 for today). */
export function isoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function validateExportSale(
  values: ExportSaleFormValues,
  fields: Field[] = STEP_FIELDS.flat(),
  options: ValidateExportSaleOptions = {},
): FieldErrors<ExportSaleFormValues> {
  const errors: FieldErrors<ExportSaleFormValues> = {};
  const checks = (field: Field) => fields.includes(field);

  // Order date required; max 7-day backdating grace window unless unchanged on edit
  if (checks('orderDate')) {
    if (!values.orderDate) {
      errors.orderDate = 'validation.required';
    } else if (values.orderDate !== options.originalOrderDate && values.orderDate < isoDateOffset(-7)) {
      errors.orderDate = 'exportSales.validation.orderDateTooOld';
    }
  }

  // ETD optional in draft, required on final submit; must be >= orderDate and >= today (unless unchanged)
  if (checks('etd')) {
    if (!values.etd) {
      if (!options.isDraft) errors.etd = 'validation.required';
    } else if (values.orderDate && values.etd < values.orderDate) {
      errors.etd = 'exportSales.validation.etdBeforeOrder';
    } else if (values.etd !== options.originalEtd && values.etd < isoDateOffset(0)) {
      errors.etd = 'exportSales.validation.etdInPast';
    }
  }

  // Customer name required, max 100 chars
  if (checks('customerName')) {
    const trimmed = values.customerName.trim();
    if (!trimmed) errors.customerName = 'validation.required';
    else if (trimmed.length > NAME_MAX) errors.customerName = 'validation.tooLong';
  }

  if (checks('destinationCountry') && !values.destinationCountry.trim()) {
    errors.destinationCountry = 'validation.required';
  }

  if (checks('incoterm') && !values.incoterm.trim()) {
    errors.incoterm = 'validation.required';
  }

  if (checks('speciesGrade') && !values.speciesGrade.trim()) {
    errors.speciesGrade = 'validation.required';
  }

  //Volume 0.01 – 10,000 m³, max 2 decimals, no scientific notation or signs
  if (checks('volumeM3')) {
    const raw = values.volumeM3.trim();
    if (!raw) {
      errors.volumeM3 = 'validation.required';
    } else if (!TWO_DECIMAL_RE.test(raw)) {
      errors.volumeM3 = 'exportSales.validation.maxTwoDecimals';
    } else {
      const volume = Number(raw);
      if (!Number.isFinite(volume) || volume < VOLUME_MIN || volume > VOLUME_MAX) {
        errors.volumeM3 = 'exportSales.validation.volumeRange';
      }
    }
  }

  // Contract value 1 – 100,000,000, max 2 decimals
  if (checks('totalValue')) {
    const raw = values.totalValue.trim();
    if (!raw) {
      errors.totalValue = 'validation.required';
    } else if (!TWO_DECIMAL_RE.test(raw)) {
      errors.totalValue = 'exportSales.validation.maxTwoDecimals';
    } else {
      const value = Number(raw);
      if (!Number.isFinite(value) || value < VALUE_MIN || value > VALUE_MAX) {
        errors.totalValue = 'exportSales.validation.valueRange';
      }
    }
  }

  // Order note max 500 chars
  if (checks('note') && values.note.trim().length > NOTE_MAX) {
    errors.note = 'exportSales.validation.noteTooLong';
  }

  return errors;
}

/** The step that holds the first error, so the form can jump there. -1 if none. */
export function firstStepWithError(errors: FieldErrors<ExportSaleFormValues>): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

/** Converts form string values into the API payload (drafts may have empty numeric fields). */
export function toExportSaleInput(values: ExportSaleFormValues): ExportSaleInput {
  const volumeRaw = values.volumeM3.trim();
  const valueRaw = values.totalValue.trim();
  const parsedVolume = volumeRaw && TWO_DECIMAL_RE.test(volumeRaw) ? Number(volumeRaw) : undefined;
  const parsedValue = valueRaw && TWO_DECIMAL_RE.test(valueRaw) ? Number(valueRaw) : undefined;

  return {
    orderDate: values.orderDate,
    etd: values.etd || undefined,
    customerName: values.customerName.trim(),
    destinationCountry: values.destinationCountry.trim(),
    incoterm: values.incoterm.trim(),
    container: values.container.trim() || '1 × 20 ft',
    speciesGrade: values.speciesGrade.trim(),
    currency: values.currency,
    volumeM3: parsedVolume,
    totalValue: parsedValue,
    note: values.note.trim() || undefined,
  };
}
