'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { useBackupSchedule } from '../hooks/useBackupSchedule';
import { useText } from '../hooks/useText';
import {
  RETENTION_RANGE,
  isScheduleChanged,
  toForm,
  toSchedule,
  validateSchedule,
  type ScheduleForm,
} from '../schemas/backupSchedule';
import { STORAGE_LOCATIONS, type BackupErrorCode, type BackupSchedule, type StorageLocation } from '../types/backupConfig';
import styles from './BackupSchedulePanel.module.css';

const P = 'backupConfig.schedule.'; 

interface ScheduleFormViewProps {
  initial: BackupSchedule;
  isSaving: boolean;
  errorCode: BackupErrorCode | null;
  onSave: (schedule: BackupSchedule) => Promise<boolean>;
}

function ScheduleFormView({ initial, isSaving, errorCode, onSave }: ScheduleFormViewProps) {
  const t = useText();
  const id = useId();
  const saved = toForm(initial);
  const [draft, setDraft] = useState<ScheduleForm>(saved);
  const [showErrors, setShowErrors] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const errors = validateSchedule(draft);
  const visibleErrors = showErrors ? errors : {};
  const isDirty = isScheduleChanged(draft, saved);

  const update = (patch: Partial<ScheduleForm>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setJustSaved(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowErrors(true);
    if (Object.keys(errors).length > 0) return;

    if (await onSave(toSchedule(draft))) {
      setJustSaved(true);
      setShowErrors(false);
    }
  };

  const handleDiscard = () => {
    setDraft(saved);
    setShowErrors(false);
    setJustSaved(false);
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <label className={styles.switchRow}>
        <span className={styles.switchText}>
          <span className={styles.switchLabel}>{t(`${P}enabled`)}</span>
          <span className={styles.hint}>{t(`${P}enabledHint`)}</span>
        </span>
        <input
          className={styles.switch}
          type="checkbox"
          role="switch"
          checked={draft.enabled}
          onChange={(event) => update({ enabled: event.target.checked })}
        />
      </label>

      <div className={styles.field}>
        <label htmlFor={`${id}-time`}>{t(`${P}time`)}</label>
        <input
          id={`${id}-time`}
          className={styles.input}
          type="time"
          step={60}
          value={draft.time}
          disabled={!draft.enabled}
          aria-invalid={Boolean(visibleErrors.time)}
          aria-describedby={`${id}-time-note`}
          onChange={(event) => update({ time: event.target.value })}
        />
        {visibleErrors.time ? (
          <p id={`${id}-time-note`} className={styles.error} role="alert">
            {t(visibleErrors.time.key, visibleErrors.time.params)}
          </p>
        ) : (
          <p id={`${id}-time-note`} className={styles.hint}>
            {t(`${P}timeHint`)}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-retention`}>{t(`${P}retention`)}</label>
        <input
          id={`${id}-retention`}
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={RETENTION_RANGE.min}
          max={RETENTION_RANGE.max}
          step={1}
          value={draft.retentionDays}
          aria-invalid={Boolean(visibleErrors.retentionDays)}
          aria-describedby={`${id}-retention-note`}
          onChange={(event) => update({ retentionDays: event.target.value })}
        />
        {visibleErrors.retentionDays ? (
          <p id={`${id}-retention-note`} className={styles.error} role="alert">
            {t(visibleErrors.retentionDays.key, visibleErrors.retentionDays.params)}
          </p>
        ) : (
          <p id={`${id}-retention-note`} className={styles.hint}>
            {t(`${P}retentionHint`)}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-location`}>{t(`${P}location`)}</label>
        <select
          id={`${id}-location`}
          className={`${styles.input} ${styles.select}`}
          value={draft.storageLocation}
          onChange={(event) => update({ storageLocation: event.target.value as StorageLocation })}
        >
          {STORAGE_LOCATIONS.map((value) => (
            <option key={value} value={value}>
              {t(`${P}locations.${value}`)}
            </option>
          ))}
        </select>
      </div>

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={draft.notifyOnFailure}
          onChange={(event) => update({ notifyOnFailure: event.target.checked })}
        />
        <span>{t(`${P}notify`)}</span>
      </label>

      <div className={styles.footer}>
        <p className={styles.status} aria-live="polite">
          {justSaved ? (
            <span className={styles.success}>{t('common.savedOk')}</span>
          ) : errorCode ? (
            <span className={styles.error} role="alert">
              {t(`backupConfig.errors.${errorCode}`)}
            </span>
          ) : isDirty ? (
            t('backupConfig.config.unsaved')
          ) : null}
        </p>

        <div className={styles.actions}>
          <Button variant="secondary" disabled={!isDirty || isSaving} onClick={handleDiscard}>
            {t('backupConfig.config.discard')}
          </Button>
          <Button type="submit" loading={isSaving} disabled={!isDirty}>
            {t(isSaving ? 'common.saving' : 'common.saveChanges')}
          </Button>
        </div>
      </div>
    </form>
  );
}

interface BackupSchedulePanelProps {
  onSaved?: () => void;
}

export function BackupSchedulePanel({ onSaved }: BackupSchedulePanelProps) {
  const t = useText();
  const { schedule, isLoading, hasError, save, isSaving, errorCode, retry } = useBackupSchedule(onSaved);

  return (
    <section className={styles.card} aria-busy={isLoading}>
      <h2 className={styles.title}>{t(`${P}title`)}</h2>

      {hasError ? (
        <div className={styles.state} role="alert">
          <p>{t('common.loadError')}</p>
          <Button variant="secondary" onClick={retry}>
            {t('backupConfig.backups.history.retry')}
          </Button>
        </div>
      ) : schedule === null ? (
        <div className={styles.skeletons} aria-hidden="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className={styles.skeleton} />
          ))}
        </div>
      ) : (
        <ScheduleFormView initial={schedule} isSaving={isSaving} errorCode={errorCode} onSave={save} />
      )}
    </section>
  );
}