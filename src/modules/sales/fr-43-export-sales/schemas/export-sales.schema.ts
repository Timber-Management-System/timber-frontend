/**
 * FR-43 Export Sales – form validation.
 *
 * Plain functions (no library) until a validation library is decided (docs/decisions/).
 * Error values are i18n keys, not English strings, so the UI can translate them.
 */
import type { ExportSaleCreateInput } from '../types/export-sales.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export function validateExportSaleCreate(
  input: ExportSaleCreateInput,
): FieldErrors<ExportSaleCreateInput> {
  const errors: FieldErrors<ExportSaleCreateInput> = {};

  if (!input.customerName.trim()) {
    errors.customerName = 'validation.required';
  } else if (input.customerName.length > 160) {
    errors.customerName = 'validation.tooLong';
  }

  if (!input.destinationCountry.trim()) {
    errors.destinationCountry = 'validation.required';
  }

  if (!input.volumeM3 || input.volumeM3 <= 0) {
    errors.volumeM3 = 'validation.mustBePositive';
  }

  if (!input.totalValueLkr || input.totalValueLkr <= 0) {
    errors.totalValueLkr = 'validation.mustBePositive';
  }

  if (!input.orderDate) {
    errors.orderDate = 'validation.required';
  }

  return errors;
}

