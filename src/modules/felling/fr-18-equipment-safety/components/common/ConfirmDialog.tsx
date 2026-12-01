'use client';

/**
 * Confirmation for approve / return / void. With reasonLabel set, a reason is required before confirming
 * (used for void and return-for-correction, so the history explains every change: BR-09).
 */
import { useState } from 'react';

import { Button, type ButtonVariant } from '@/shared/components/ui/Button';

import { t } from '../../i18n/t';

import { Dialog } from './Dialog';
import { describedBy, fieldStyles, FormField } from './FormField';

import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  text?: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  reasonLabel?: string;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
}

const REASON_MAX = 300;

export function ConfirmDialog(props: ConfirmDialogProps) {
  return (
    <Dialog open={props.open} onClose={props.onClose} title={props.title} size="sm">
      {/* Remount the body each time so the reason and error reset. */}
      {props.open && <ConfirmBody {...props} />}
    </Dialog>
  );
}

function ConfirmBody({
  text,
  confirmLabel,
  confirmVariant = 'primary',
  reasonLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const trimmed = reason.trim();
  const reasonError =
    reasonLabel && touched
      ? !trimmed
        ? { key: 'validation.required' }
        : trimmed.length > REASON_MAX
          ? { key: 'validation.tooLong', params: { max: REASON_MAX } }
          : undefined
      : undefined;

  async function handleConfirm() {
    setTouched(true);
    if (reasonLabel && (!trimmed || trimmed.length > REASON_MAX)) return;
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handleConfirm();
      }}
      className={styles.form}
    >
      {text && <p className={styles.text}>{text}</p>}
      {reasonLabel && (
        <FormField htmlFor="fr18-confirm-reason" label={reasonLabel} error={reasonError}>
          <textarea
            id="fr18-confirm-reason"
            className={fieldStyles.control}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            aria-invalid={Boolean(reasonError)}
            aria-describedby={describedBy('fr18-confirm-reason', { error: Boolean(reasonError) })}
            autoFocus
          />
        </FormField>
      )}
      {failed && (
        <p role="alert" className={fieldStyles.error}>
          {t('common.actionError')}
        </p>
      )}
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant={confirmVariant} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}
