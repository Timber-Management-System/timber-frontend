import { ApiError, USE_MOCK_API, api } from '@/shared/lib/api-client';
import { MockApiError } from '@/shared/lib/mock-store';
import {
  BACKUP_ERROR_CODES,
  BackupApiError,
  type BackupBackend,
  type BackupErrorCode,
  type BackupPage,
  type BackupRecord,
  type BackupSchedule,
  type BackupSummary,
  type SettingsSection,
  type SystemSettings,
} from '../types/backupConfig';
import { mockBackend } from './backupConfig.mock';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const RESTORE_TIMEOUT_MS = 5 * 60_000;
const NO_STORE = { cache: 'no-store' } as const;

const realBackend: BackupBackend = {
  fetchBackups: ({ filters, page, pageSize }) =>
    api.get<BackupPage>('/backups', { ...NO_STORE, query: { page, pageSize, type: filters.type } }),
  fetchBackupSummary: () => api.get<BackupSummary>('/backups/summary', NO_STORE),
  runBackup: () => api.post<BackupRecord>('/backups'),
  restoreBackup: (id, request) =>
    api.post<void>(`/backups/${id}/restore`, request, { signal: AbortSignal.timeout(RESTORE_TIMEOUT_MS) }),
  backupDownloadUrl: (id) => `${API_URL}/backups/${id}/download`,
  fetchBackupSchedule: () => api.get<BackupSchedule>('/backups/schedule', NO_STORE),
  saveBackupSchedule: (schedule) => api.put<BackupSchedule>('/backups/schedule', schedule),
  fetchSettings: <S extends SettingsSection>(section: S) =>
    api.get<SystemSettings[S]>(`/settings/${section}`, NO_STORE),
  saveSettings: <S extends SettingsSection>(section: S, value: SystemSettings[S]) =>
    api.put<SystemSettings[S]>(`/settings/${section}`, value),
};

const backend: BackupBackend = USE_MOCK_API ? mockBackend : realBackend;

const toErrorCode = (code: unknown): BackupErrorCode =>
  (BACKUP_ERROR_CODES as readonly unknown[]).includes(code) ? (code as BackupErrorCode) : 'UNKNOWN';

function toBackupError(error: unknown): BackupApiError {
  if (error instanceof BackupApiError) return error;
  if (error instanceof ApiError) return new BackupApiError(toErrorCode((error.body as { code?: unknown } | undefined)?.code), error.status);
  if (error instanceof MockApiError) return new BackupApiError(toErrorCode(error.code), error.status);
  return new BackupApiError('UNKNOWN');
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw toBackupError(error);
  }
}

export const fetchBackups: BackupBackend['fetchBackups'] = (query) => call(() => backend.fetchBackups(query));
export const fetchBackupSummary: BackupBackend['fetchBackupSummary'] = () => call(() => backend.fetchBackupSummary());
export const runBackup: BackupBackend['runBackup'] = () => call(() => backend.runBackup());
export const restoreBackup: BackupBackend['restoreBackup'] = (id, request) => call(() => backend.restoreBackup(id, request));
export const backupDownloadUrl: BackupBackend['backupDownloadUrl'] = (id) => backend.backupDownloadUrl(id);
export const fetchBackupSchedule: BackupBackend['fetchBackupSchedule'] = () => call(() => backend.fetchBackupSchedule());
export const saveBackupSchedule: BackupBackend['saveBackupSchedule'] = (schedule) =>
  call(() => backend.saveBackupSchedule(schedule));
export const fetchSettings: BackupBackend['fetchSettings'] = (section) => call(() => backend.fetchSettings(section));
export const saveSettings: BackupBackend['saveSettings'] = (section, value) =>
  call(() => backend.saveSettings(section, value));