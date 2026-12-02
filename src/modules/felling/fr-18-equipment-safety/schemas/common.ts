/**
 * Validation helpers shared by the FR-18 forms. No validation library is chosen yet (docs/decisions/),
 * so forms use plain functions. Errors are i18n keys (+ params), never English text.
 */
export interface FieldError {
  key: string;
  params?: Record<string, string | number>;
}

export type FieldErrors<T> = Partial<Record<keyof T, FieldError>>;

export function hasErrors<T>(errors: FieldErrors<T>): boolean {
  return Object.keys(errors).length > 0;
}

export const required = (): FieldError => ({ key: 'validation.required' });
export const tooLong = (max: number): FieldError => ({ key: 'validation.tooLong', params: { max } });

/** Required text with a maximum length (after trimming). */
export function checkText(value: string, max: number, isRequired = true): FieldError | undefined {
  const text = value.trim();
  if (!text) return isRequired ? required() : undefined;
  if (text.length > max) return tooLong(max);
  return undefined;
}

/** Optional number between min and max. Empty → undefined (no error). */
export function checkNumber(value: string, max: number, { integer = false } = {}): FieldError | undefined {
  const text = value.trim();
  if (!text) return undefined;
  const n = Number(text);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) return { key: 'validation.notANumber' };
  if (n < 0) return { key: 'validation.negative' };
  if (n > max) return { key: 'validation.tooLarge', params: { max } };
  return undefined;
}
