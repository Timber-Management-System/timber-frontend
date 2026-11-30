// /**
//  * FR-43 Export Sales – form validation.
//  *
//  * Plain functions (no library) until a validation library is decided (docs/decisions/).
//  * Error values are i18n keys, not English strings, so the UI can translate them.
//  */
// import type { ExportSaleCreateInput } from '../types/export-sales.types';

// export type FieldErrors<T> = Partial<Record<keyof T, string>>;

// export function validateExportSaleCreate(
//   input: ExportSaleCreateInput,
// ): FieldErrors<ExportSaleCreateInput> {
//   const errors: FieldErrors<ExportSaleCreateInput> = {};

//   if (!input.customerName.trim()) {
//     errors.customerName = 'validation.required';
//   } else if (input.customerName.length > 160) {
//     errors.customerName = 'validation.tooLong';
//   }

//   if (!input.destinationCountry.trim()) {
//     errors.destinationCountry = 'validation.required';
//   }

//   if (!input.volumeM3 || input.volumeM3 <= 0) {
//     errors.volumeM3 = 'validation.mustBePositive';
//   }

//   if (!input.totalValueLkr || input.totalValueLkr <= 0) {
//     errors.totalValueLkr = 'validation.mustBePositive';
//   }

//   if (!input.orderDate) {
//     errors.orderDate = 'validation.required';
//   }

//   return errors;
// }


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
 * Fields on each step of the form popup. "Continue" checks only the current step;
 * the final Review step has none. Keep in the same order as the steps in ExportSaleFormDialog.
 */
export const STEP_FIELDS: Field[][] = [
  ['orderDate', 'customerName', 'destinationCountry'],
  ['volumeM3', 'totalValueLkr', 'note'],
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

  if (checks('volumeM3')) {
    const volume = Number(values.volumeM3);
    if (!values.volumeM3.trim()) errors.volumeM3 = 'validation.required';
    else if (!Number.isFinite(volume) || volume <= 0) errors.volumeM3 = 'validation.positiveNumber';
  }

  if (checks('totalValueLkr')) {
    const value = Number(values.totalValueLkr);
    if (!values.totalValueLkr.trim()) errors.totalValueLkr = 'validation.required';
    else if (!Number.isFinite(value) || value <= 0) errors.totalValueLkr = 'validation.positiveNumber';
  }

  return errors;
}

/** The step that holds the first error, so the form can jump there. -1 if none. */
export function firstStepWithError(errors: FieldErrors<ExportSaleFormValues>): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

/** Converts form string values into the API payload (drafts may have empty numeric fields). */
export function toExportSaleInput(values: ExportSaleFormValues): ExportSaleInput {
  const volume = values.volumeM3.trim();
  const totalValue = values.totalValueLkr.trim();
  return {
    orderDate: values.orderDate,
    customerName: values.customerName.trim(),
    destinationCountry: values.destinationCountry.trim(),
    volumeM3: volume ? Number(volume) : undefined,
    totalValueLkr: totalValue ? Number(totalValue) : undefined,
    note: values.note.trim() || undefined,
  };
}