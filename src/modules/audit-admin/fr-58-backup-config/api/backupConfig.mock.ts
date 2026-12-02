import {
  BackupApiError,
  RESTORE_CONFIRMATION,
  type BackupBackend,
  type BackupRecord,
  type BackupSchedule,
  type BackupStatus,
  type BackupType,
  type SystemSettings,
} from '../types/backupConfig';

const MB = 1024 * 1024;
const GB = 1024 * MB;
const DELAY_MS = 300;
const MOCK_ADMIN_PASSWORD = 'Timber@123';

const delay = () => new Promise<void>((resolve) => setTimeout(resolve, DELAY_MS));
const backupCode = (id: number) => `BKP-${String(id).padStart(4, '0')}`;

function seed(id: number, createdAt: string, type: BackupType, sizeMb: number | null): BackupRecord {
  return {
    id,
    code: backupCode(id),
    createdAt,
    type,
    status: sizeMb === null ? 'FAILED' : 'SUCCESS',
    sizeBytes: sizeMb === null ? null : sizeMb * MB,
    createdBy: type === 'MANUAL' ? 'Admin' : null,
    errorMessage: sizeMb === null ? 'Database dump failed (exit code 2).' : null,
  };
}

let backups: BackupRecord[] = [
  seed(128, '2026-11-11T20:30:00Z', 'AUTO', 420),
  seed(127, '2026-11-11T09:42:00Z', 'MANUAL', 418),
  seed(126, '2026-11-10T20:30:00Z', 'AUTO', 417),
  seed(125, '2026-11-09T20:30:00Z', 'AUTO', null),
  seed(124, '2026-11-08T20:30:00Z', 'AUTO', 412),
  seed(123, '2026-11-07T20:30:00Z', 'AUTO', 410),
  seed(122, '2026-11-07T06:10:00Z', 'MANUAL', 409),
  seed(121, '2026-11-06T20:30:00Z', 'AUTO', 408),
];

let schedule: BackupSchedule = {
  enabled: true,
  time: '02:00',
  retentionDays: 30,
  storageLocation: 'LOCAL',
  notifyOnFailure: true,
};

const settings: SystemSettings = {
  general: {
    companyName: 'Timber Co. (Pvt) Ltd.',
    registrationNo: 'PV 00123456',
    phone: '+94 11 000 0000',
    email: 'info@company.lk',
    address: 'No. 25, Main Street, Colombo',
    logoUrl: null,
    currency: 'LKR',
    dateFormat: 'dd/MM/yyyy',
    timeZone: 'Asia/Colombo',
    lengthUnit: 'm',
    language: 'en',
    fiscalYearStartMonth: 1,
  },
  security: {
    sessionTimeoutMinutes: 30,
    maxFailedLogins: 5,
    lockoutMinutes: 15,
    passwordMinLength: 8,
    passwordExpiryDays: 90,
    passwordHistoryCount: 3,
    requireUppercase: true,
    requireNumber: true,
    requireSpecialChar: true,
    mfaForAdmins: true,
    mfaForAll: false,
  },
};

function newBackup(type: BackupType, status: BackupStatus, sizeBytes: number | null): BackupRecord {
  const id = Math.max(...backups.map((backup) => backup.id)) + 1;

  return {
    id,
    code: backupCode(id),
    createdAt: new Date().toISOString(),
    type,
    status,
    sizeBytes,
    createdBy: 'Admin',
    errorMessage: null,
  };
}

const patchBackup = (id: number, patch: Partial<BackupRecord>) => {
  backups = backups.map((backup) => (backup.id === id ? { ...backup, ...patch } : backup));
};

export const mockBackend: BackupBackend = {
  fetchBackups: async ({ filters, page, pageSize }) => {
    await delay();

    const matches = backups.filter((backup) => !filters.type || backup.type === filters.type);
    const start = (page - 1) * pageSize;

    return { items: matches.slice(start, start + pageSize), page, pageSize, totalItems: matches.length };
  },

  fetchBackupSummary: async () => {
    await delay();

    const finished = backups.filter((backup) => backup.status !== 'RUNNING');
    const successful = backups.filter((backup) => backup.status === 'SUCCESS');

    return {
      lastBackupAt: finished[0]?.createdAt ?? null,
      lastBackupStatus: finished[0]?.status ?? null,
      nextBackupAt: schedule.enabled ? '2026-11-12T20:30:00Z' : null,
      retentionDays: schedule.retentionDays,
      oldestBackupAt: successful[successful.length - 1]?.createdAt ?? null,
      storageUsedBytes: successful.reduce((total, backup) => total + (backup.sizeBytes ?? 0), 0),
      storageLimitBytes: 50 * GB,
    };
  },

  runBackup: async () => {
    await delay();

    if (backups.some((backup) => backup.status === 'RUNNING')) throw new BackupApiError('OPERATION_IN_PROGRESS', 409);

    const running = newBackup('MANUAL', 'RUNNING', null);
    backups = [running, ...backups];

    setTimeout(() => patchBackup(running.id, { status: 'SUCCESS', sizeBytes: 421 * MB }), 3000);

    return running;
  },

  restoreBackup: async (id, { password, confirmation }) => {
    await delay();

    const target = backups.find((backup) => backup.id === id);
    if (!target || target.status !== 'SUCCESS') throw new BackupApiError('BACKUP_NOT_RESTORABLE', 409);
    if (confirmation !== RESTORE_CONFIRMATION) throw new BackupApiError('INVALID_CONFIRMATION', 400);
    if (password !== MOCK_ADMIN_PASSWORD) throw new BackupApiError('INVALID_PASSWORD', 403);
    backups = [newBackup('SAFETY', 'SUCCESS', 421 * MB), ...backups];
  },

  backupDownloadUrl: (id) => `data:text/plain;charset=utf-8,${encodeURIComponent(`Mock backup ${backupCode(id)}`)}`,

  fetchBackupSchedule: async () => {
    await delay();
    return { ...schedule };
  },

  saveBackupSchedule: async (value) => {
    await delay();
    schedule = { ...value };
    return { ...schedule };
  },

  fetchSettings: async (section) => {
    await delay();
    return structuredClone(settings[section]);
  },

  saveSettings: async (section, value) => {
    await delay();
    settings[section] = structuredClone(value);
    return structuredClone(value);
  },
};