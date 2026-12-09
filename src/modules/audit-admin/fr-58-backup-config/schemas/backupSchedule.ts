import type { BackupSchedule, StorageLocation } from '../types/backupConfig';

export const RETENTION_RANGE = { min: 1, max: 365 } as const;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface ScheduleForm {
  enabled: boolean;
  time: string; // "HH:mm"
  retentionDays: string;
  storageLocation: StorageLocation;
  notifyOnFailure: boolean;
}

export interface FieldError {
  key: string;
  params?: Record<string, number>;
}

export type ScheduleErrors = Partial<Record<'time' | 'retentionDays', FieldError>>;

export const toForm = (schedule: BackupSchedule): ScheduleForm => ({
  enabled: schedule.enabled,
  time: schedule.time,
  retentionDays: String(schedule.retentionDays),
  storageLocation: schedule.storageLocation,
  notifyOnFailure: schedule.notifyOnFailure,
});

export const toSchedule = (form: ScheduleForm): BackupSchedule => ({
  ...form,
  retentionDays: Number(form.retentionDays),
});

export function validateSchedule(form: ScheduleForm): ScheduleErrors {
  const errors: ScheduleErrors = {};
  const days = Number(form.retentionDays);

  if (form.enabled && !TIME_PATTERN.test(form.time)) {
    errors.time = { key: 'backupConfig.validation.time' };
  }

  if (form.retentionDays.trim() === '' || !Number.isInteger(days) || days < RETENTION_RANGE.min || days > RETENTION_RANGE.max) {
    errors.retentionDays = { key: 'backupConfig.validation.range', params: RETENTION_RANGE };
  }

  return errors;
}

export const isScheduleChanged = (a: ScheduleForm, b: ScheduleForm) =>
  a.enabled !== b.enabled ||
  a.time !== b.time ||
  a.retentionDays !== b.retentionDays ||
  a.storageLocation !== b.storageLocation ||
  a.notifyOnFailure !== b.notifyOnFailure;