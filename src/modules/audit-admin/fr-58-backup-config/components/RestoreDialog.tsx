'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { useRestoreBackup } from '../hooks/useRestoreBackup';
import { useText } from '../hooks/useText';
import { RESTORE_CONFIRMATION, type BackupRecord } from '../types/backupConfig';

import { TypeBadge } from './BackupBadge';
import { formatBytes, formatDateTime } from './format';

import styles from './RestoreDialog.module.css';

const P = 'backupConfig.restore.';
const H = 'backupConfig.backups.history.col.';
const RELOAD_DELAY_MS = 2000;

interface RestoreFormProps {
  backup: BackupRecord;
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
}

function RestoreForm({
  backup,
  onClose,
  onBusyChange,
}: RestoreFormProps) {
  const t = useText();

  const {
    restore,
    isRestoring,
    isDone,
    errorCode,
  } = useRestoreBackup();

  const [understood, setUnderstood] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const id = useId();

  const canSubmit =
    understood &&
    password.length > 0 &&
    confirmation.trim() === RESTORE_CONFIRMATION &&
    !isRestoring;

  // Keep the parent dialog informed about the restore operation.
  useEffect(() => {
    onBusyChange(isRestoring);

    return () => {
      onBusyChange(false);
    };
  }, [isRestoring, onBusyChange]);

  // Reload after a successful restore.
  useEffect(() => {
    if (!isDone) return;

    const timer = window.setTimeout(() => {
      window.location.reload();
    }, RELOAD_DELAY_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isDone]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit) return;

    restore(backup.id, {
      password,
      confirmation: confirmation.trim(),
    });
  };

  return (
    <div className={styles.panel}>
      {/* Dialog header */}
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <h2
            id="restore-dialog-title"
            className={styles.title}
          >
            {t(`${P}title`, { code: backup.code })}
          </h2>
        </div>

        <button
          type="button"
          className={styles.closeButton}
          aria-label={t('common.close')}
          disabled={isRestoring}
          onClick={onClose}
        >
          <span aria-hidden="true">×</span>
        </button>
      </header>

      {isDone ? (
        <div className={styles.done} role="status">
          <span className={styles.doneIcon} aria-hidden="true">
            <Icon name="check" size={28} />
          </span>

          <p className={styles.doneTitle}>
            {t(`${P}done`, { code: backup.code })}
          </p>

          <p className={styles.doneText}>
            {t(`${P}doneReload`)}
          </p>
        </div>
      ) : (
        <form
          className={styles.form}
          onSubmit={handleSubmit}
        >
          {/* Warning message */}
          <div className={styles.warning} role="note">
            <span className={styles.warningIcon} aria-hidden="true">
              <Icon name="warning" size={20} />
            </span>

            <div className={styles.warningContent}>
              <p className={styles.warningTitle}>
                {t(`${P}warningTitle`)}
              </p>

              <p className={styles.warningText}>
                {t(`${P}warningText`, {
                  date: formatDateTime(backup.createdAt),
                })}
              </p>
            </div>
          </div>

          {/* Backup details */}
          <section
            className={styles.detailsSection}
            aria-label={t(`${P}title`, { code: backup.code })}
          >
            <dl className={styles.details}>
              <div className={styles.detailItem}>
                <dt>{t(`${H}id`)}</dt>
                <dd>
                  <span className="tabular-id">
                    {backup.code}
                  </span>
                </dd>
              </div>

              <div className={styles.detailItem}>
                <dt>{t(`${H}created`)}</dt>
                <dd>{formatDateTime(backup.createdAt)}</dd>
              </div>

              <div className={styles.detailItem}>
                <dt>{t(`${H}type`)}</dt>
                <dd>
                  <TypeBadge type={backup.type} />
                </dd>
              </div>

              <div className={styles.detailItem}>
                <dt>{t(`${H}size`)}</dt>
                <dd>
                  {backup.sizeBytes === null
                    ? '—'
                    : formatBytes(backup.sizeBytes)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Confirmation checkbox */}
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={understood}
              onChange={(event) => {
                setUnderstood(event.target.checked);
              }}
            />

            <span>{t(`${P}understand`)}</span>
          </label>

          {/* Password field */}
          <div className={styles.field}>
            <label htmlFor={`${id}-password`}>
              {t(`${P}password`)}
            </label>

            <input
              id={`${id}-password`}
              className={styles.input}
              type="password"
              autoComplete="current-password"
              aria-describedby={`${id}-password-hint`}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />

            <p
              id={`${id}-password-hint`}
              className={styles.hint}
            >
              {t(`${P}passwordHint`)}
            </p>
          </div>

          {/* Confirmation text field */}
          <div className={styles.field}>
            <label htmlFor={`${id}-confirm`}>
              {t(`${P}confirmLabel`, {
                word: RESTORE_CONFIRMATION,
              })}
            </label>

            <input
              id={`${id}-confirm`}
              className={`${styles.input} tabular-id`}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={confirmation}
              onChange={(event) => {
                setConfirmation(event.target.value);
              }}
            />
          </div>

          <p className={styles.hint}>
            {t(`${P}helper`)}
          </p>

          {/* Error message */}
          {errorCode && (
            <p className={styles.error} role="alert">
              {t(`backupConfig.errors.${errorCode}`)}
            </p>
          )}

          {/* Sticky footer actions */}
          <footer className={styles.actions}>
            <Button
              variant="secondary"
              disabled={isRestoring}
              onClick={onClose}
            >
              {t('common.cancel')}
            </Button>

            <Button
              type="submit"
              variant="danger"
              loading={isRestoring}
              disabled={!canSubmit}
            >
              {t(`${P}${isRestoring ? 'submitting' : 'submit'}`)}
            </Button>
          </footer>
        </form>
      )}
    </div>
  );
}

interface RestoreDialogProps {
  backup: BackupRecord | null;
  onClose: () => void;
}

export function RestoreDialog({
  backup,
  onClose,
}: RestoreDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isBusy = useRef(false);

  const setBusy = useCallback((busy: boolean) => {
    isBusy.current = busy;
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (backup && !dialog.open) {
      dialog.showModal();
    }

    if (!backup && dialog.open) {
      dialog.close();
    }
  }, [backup]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="restore-dialog-title"
      onCancel={(event) => {
        if (isBusy.current) {
          event.preventDefault();
        }
      }}
      onClose={onClose}
      onClick={(event) => {
        if (
          event.target === event.currentTarget &&
          !isBusy.current
        ) {
          onClose();
        }
      }}
    >
      {backup && (
        <RestoreForm
          key={backup.id}
          backup={backup}
          onClose={onClose}
          onBusyChange={setBusy}
        />
      )}
    </dialog>
  );
}
