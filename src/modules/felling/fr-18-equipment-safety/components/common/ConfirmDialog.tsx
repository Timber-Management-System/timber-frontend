'use client';

/**
 * Confirmation for approve / return / void. With reasonLabel set, a reason is required before confirming
 * (used for void and return-for-correction, so the history explains every change: BR-09).
 */
import { useState } from 'react';

import { Button, type ButtonVariant } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';

import { useFr18T } from '../../i18n/t';

import { Dialog } from './Dialog';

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
  const t = useFr18T();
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
        <TextAreaField
          label={reasonLabel}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={reasonError && t(reasonError.key, reasonError.params)}
          autoFocus
        />
      )}
      {failed && <Callout tone="crit">{t('common.actionError')}</Callout>}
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
