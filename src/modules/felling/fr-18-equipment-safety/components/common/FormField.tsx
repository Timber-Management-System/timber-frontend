import type { ReactNode } from 'react';

import { Icon } from '@/shared/components/ui/Icon';

import { t } from '../../i18n/t';
import type { FieldError } from '../../schemas/common';

import styles from './fields.module.css';

export const fieldStyles = styles;

/** ids for aria-describedby: pass the same id you gave FormField's htmlFor. */
export function describedBy(id: string, opts: { hint?: boolean; error?: boolean }): string | undefined {
  const ids = [opts.hint && `${id}-hint`, opts.error && `${id}-error`].filter(Boolean);
  return ids.length ? ids.join(' ') : undefined;
}

interface FormFieldProps {
  htmlFor: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: FieldError;
  className?: string;
  children: ReactNode;
}

/**
 * Label + control + hint + error. The control inside must use id={htmlFor},
 * aria-invalid={Boolean(error)} and aria-describedby={describedBy(htmlFor, { hint, error })}.
 */
export function FormField({ htmlFor, label, optional, hint, error, className, children }: FormFieldProps) {
  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}>({t('common.optional')})</span>}
      </label>
      {children}
      {hint && (
        <p id={`${htmlFor}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${htmlFor}-error`} className={styles.error}>
          <Icon name="warning" size={14} />
          {t(error.key, error.params)}
        </p>
      )}
    </div>
  );
}
