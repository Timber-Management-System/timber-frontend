import {
  BACKUP_ERROR_CODES,
  BackupApiError,
  type BackupBackend,
  type BackupErrorCode,
  type BackupPage,
  type BackupRecord,
  type BackupSchedule,
  type BackupSummary,
} from '../types/backupConfig';
import { mockBackend } from './backupConfig.mock';

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

const toErrorCode = (code: unknown): BackupErrorCode =>
  (BACKUP_ERROR_CODES as readonly unknown[]).includes(code) ? (code as BackupErrorCode) : 'UNKNOWN';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
    throw new BackupApiError(toErrorCode(body?.code), response.status);
  }

  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

const realBackend: BackupBackend = {
  fetchBackups: ({ filters, page, pageSize }) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.type) params.set('type', filters.type);

    return request<BackupPage>(`/backups?${params}`);
  },
  fetchBackupSummary: () => request<BackupSummary>('/backups/summary'),
  runBackup: () => request<BackupRecord>('/backups', { method: 'POST' }),
  restoreBackup: (id, body) => request<void>(`/backups/${id}/restore`, { method: 'POST', body: JSON.stringify(body) }),
  backupDownloadUrl: (id) => `${API_URL}/backups/${id}/download`,
  fetchBackupSchedule: () => request<BackupSchedule>('/backups/schedule'),
  saveBackupSchedule: (schedule) =>
    request<BackupSchedule>('/backups/schedule', { method: 'PUT', body: JSON.stringify(schedule) }),
  fetchSettings: (section) => request(`/settings/${section}`),
  saveSettings: (section, value) => request(`/settings/${section}`, { method: 'PUT', body: JSON.stringify(value) }),
};

const backend = USE_MOCK ? mockBackend : realBackend;

export const {
  fetchBackups,
  fetchBackupSummary,
  runBackup,
  restoreBackup,
  backupDownloadUrl,
  fetchBackupSchedule,
  saveBackupSchedule,
  fetchSettings,
  saveSettings,
} = backend;