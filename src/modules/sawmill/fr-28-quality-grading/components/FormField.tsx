import { useId, type ReactNode } from 'react';

import { getValidationMessage } from '../schemas/inspection.schema';

import styles from '../styles/quality-grading.module.css';

export interface FieldControlProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
  'aria-required': true | undefined;
}

interface FormFieldProps {
  label: string;
  /** Validation code (see schemas/inspection.schema.ts). */
  error?: string;
  hint?: string;
  required?: boolean;
  /** Spans both columns of the form grid. */
  wide?: boolean;
  children: (control: FieldControlProps) => ReactNode;
}

/** Label + control + hint + error message, wired together for screen readers. */
export function FormField({ label, error, hint, required = false, wide = false, children }: FormFieldProps) {
  const id = useId();
  const message = getValidationMessage(error);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = message ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`${styles.field} ${wide ? styles.fieldWide : ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && (
          <span aria-hidden="true" className={styles.required}>
            {' '}
            *
          </span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': message ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required ? true : undefined,
      })}
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      {message && (
        <p id={errorId} className={styles.error}>
          {message}
        </p>
      )}
    </div>
  );
}
