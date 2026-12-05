'use client';

import { useId, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { useText } from '../hooks/useText';
import type { FieldError } from '../schemas/backupSchedule';
import type { BackupErrorCode } from '../types/backupConfig';
import styles from './FormFields.module.css';

export function FormSection({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      <div className={styles.grid}>{children}</div>
      {footer && <div className={styles.sectionFooter}>{footer}</div>}
    </section>
  );
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: FieldError;
  wide?: boolean;
  children: (control: { id: string; invalid: boolean; describedBy?: string }) => ReactNode;
}

function Field({ label, hint, error, wide, children }: FieldProps) {
  const t = useText();
  const id = useId();
  const noteId = `${id}-note`;

  return (
    <div className={`${styles.field} ${wide ? styles.wide : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, invalid: Boolean(error), describedBy: error || hint ? noteId : undefined })}
      {error ? (
        <p id={noteId} className={styles.error} role="alert">
          {t(error.key, error.params)}
        </p>
      ) : hint ? (
        <p id={noteId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type FieldBase = Omit<FieldProps, 'children'>;
type NativeInput = Pick<ComponentPropsWithoutRef<'input'>, 'min' | 'max' | 'step' | 'inputMode' | 'autoComplete'>;

interface TextFieldProps extends FieldBase, NativeInput {
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'tel' | 'number';
  mono?: boolean;
}

export function TextField({ value, onChange, type = 'text', mono, label, hint, error, wide, ...native }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} wide={wide}>
      {({ id, invalid, describedBy }) => (
        <input
          id={id}
          className={`${styles.input} ${mono ? 'tabular-id' : ''}`}
          type={type}
          value={value}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
          {...native}
        />
      )}
    </Field>
  );
}

interface SelectFieldProps extends FieldBase {
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

export function SelectField({ value, options, onChange, label, hint, error, wide }: SelectFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} wide={wide}>
      {({ id, invalid, describedBy }) => (
        <select
          id={id}
          className={`${styles.input} ${styles.select}`}
          value={value}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

interface ToggleProps {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function CheckField({ label, checked, disabled, onChange }: ToggleProps) {
  return (
    <label className={styles.check}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function SwitchField({ label, hint, checked, disabled, onChange }: ToggleProps) {
  return (
    <label className={styles.switchRow}>
      <span className={styles.switchText}>
        <span className={styles.switchLabel}>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </span>
      <input
        className={styles.switch}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

interface FormFooterProps {
  isDirty: boolean;
  isSaving: boolean;
  justSaved: boolean;
  errorCode: BackupErrorCode | null;
  onDiscard: () => void;
}

export function FormFooter({ isDirty, isSaving, justSaved, errorCode, onDiscard }: FormFooterProps) {
  const t = useText();

  return (
    <footer className={styles.footer}>
      <p className={styles.status} aria-live="polite">
        {justSaved ? (
          <span className={styles.success}>{t('common.savedOk')}</span>
        ) : errorCode ? (
          <span className={styles.errorText} role="alert">
            {t(`backupConfig.errors.${errorCode}`)}
          </span>
        ) : isDirty ? (
          t('backupConfig.config.unsaved')
        ) : null}
      </p>

      <div className={styles.actions}>
        <Button variant="secondary" disabled={!isDirty || isSaving} onClick={onDiscard}>
          {t('backupConfig.config.discard')}
        </Button>
        <Button type="submit" loading={isSaving} disabled={!isDirty}>
          {t(isSaving ? 'common.saving' : 'common.saveChanges')}
        </Button>
      </div>
    </footer>
  );
}

interface FormStateProps {
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  children: ReactNode;
}

export function FormState({ isLoading, hasError, onRetry, children }: FormStateProps) {
  const t = useText();

  if (hasError) {
    return (
      <div className={styles.state} role="alert">
        <p>{t('common.loadError')}</p>
        <Button variant="secondary" onClick={onRetry}>
          {t('backupConfig.backups.history.retry')}
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.skeletons} aria-hidden="true">
        {[0, 1, 2].map((row) => (
          <div key={row} className={styles.skeleton} />
        ))}
      </div>
    );
  }

  return <>{children}</>;
}