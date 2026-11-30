/**
 * FR-43 Export Sales - per-step form validation.
 *
 * Plain functions until a validation library is decided (docs/decisions/).
 * Error values are i18n keys (WR-08), not English strings: show them with t(error).
 */
import type { ExportSaleFormValues, ExportSaleInput } from '../types/export-sales.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
type Field = keyof ExportSaleFormValues;

export const NAME_MAX = 160;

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

export function validateExportSale(
  values: ExportSaleFormValues,
  fields: Field[] = STEP_FIELDS.flat(),
): FieldErrors<ExportSaleFormValues> {
  const errors: FieldErrors<ExportSaleFormValues> = {};
  const checks = (field: Field) => fields.includes(field);

  if (checks('orderDate') && !values.orderDate) {
    errors.orderDate = 'validation.required';
  }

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

  if (checks('volumeM3')) {
    const volume = Number(values.volumeM3);
    if (!values.volumeM3.trim()) errors.volumeM3 = 'validation.required';
    else if (!Number.isFinite(volume) || volume <= 0) errors.volumeM3 = 'validation.positiveNumber';
  }

  if (checks('totalValue')) {
    const value = Number(values.totalValue);
    if (!values.totalValue.trim()) errors.totalValue = 'validation.required';
    else if (!Number.isFinite(value) || value <= 0) errors.totalValue = 'validation.positiveNumber';
  }

  return errors;
}

/** The step that holds the first error, so the form can jump there. -1 if none. */
export function firstStepWithError(errors: FieldErrors<ExportSaleFormValues>): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

/** Converts form string values into the API payload (drafts may have empty fields). */
export function toExportSaleInput(values: ExportSaleFormValues): ExportSaleInput {
  const volume = values.volumeM3.trim();
  const totalValue = values.totalValue.trim();
  return {
    orderDate: values.orderDate,
    etd: values.etd || undefined,
    customerName: values.customerName.trim(),
    destinationCountry: values.destinationCountry.trim(),
    incoterm: values.incoterm.trim(),
    container: values.container.trim() || '1 × 20 ft',
    speciesGrade: values.speciesGrade.trim(),
    currency: values.currency,
    volumeM3: volume ? Number(volume) : undefined,
    totalValue: totalValue ? Number(totalValue) : undefined,
    note: values.note.trim() || undefined,
  };
}
