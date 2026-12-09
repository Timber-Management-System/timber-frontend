/**
 * Props for the shared TextField / SelectField / TextAreaField in the FR-18 forms:
 *   const field = fieldBinder({ t, values, errors, set, fid });
 *   <TextField type="date" {...field('usageDate', t('equipment.fields.usageDate'))} />
 * Validation errors are i18n keys (schemas/), translated here. The id lets save() focus the first error.
 */
import type { ChangeEvent } from 'react';

import type { Fr18Translate } from '../../i18n/t';
import type { FieldErrors } from '../../schemas/common';

type ChangeHandler = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;

interface BinderInput<V> {
  t: Fr18Translate;
  values: V;
  errors: FieldErrors<V>;
  set: (name: keyof V) => ChangeHandler;
  fid: (name: keyof V) => string;
}

export function fieldBinder<V extends { [K in keyof V]: string }>({ t, values, errors, set, fid }: BinderInput<V>) {
  return (name: keyof V, label: string, extra: { optional?: boolean; hint?: string } = {}) => {
    const error = errors[name];
    return {
      id: fid(name),
      label: extra.optional ? `${label} (${t('common.optional')})` : label,
      hint: extra.hint,
      value: values[name],
      onChange: set(name),
      error: error ? t(error.key, error.params) : undefined,
    };
  };
}

/** Work order options for the selects (reference only; the site is shown read-only next to it). */
export function workOrderOptions(workOrders: { reference: string }[]) {
  return workOrders.map((w) => ({ value: w.reference, label: w.reference }));
}
