import { MockApiError, mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';
import {
  RESTORE_CONFIRMATION,
  type BackupBackend,
  type BackupRecord,
  type BackupSchedule,
  type BackupStatus,
  type BackupType,
  type GeneralSettings,
  type SecuritySettings,
  type SettingsSection,
  type SystemSettings,
} from '../types/backupConfig';

const MB = 1024 * 1024;
const GB = 1024 * MB;
const RUN_MS = 3000; 
const COMPANY_UTC_OFFSET_MINUTES = 330; 
const MOCK_ADMIN_PASSWORD = 'Timber@123';

const KEYS = { backups: 'fr58-backups', schedule: 'fr58-schedule', general: 'fr58-general' } as const;

const backupCode = (id: number) => `BKP-${String(id).padStart(4, '0')}`;

function at(daysAgo: number, hours: number, minutes: number): string {
  const date = new Date();
  date.setUTCHours(hours, minutes, 0, 0);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString();
}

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

const seedBackups = (): BackupRecord[] => [
  seed(128, at(1, 20, 30), 'AUTO', 420),
  seed(127, at(1, 9, 42), 'MANUAL', 418),
  seed(126, at(2, 20, 30), 'AUTO', 417),
  seed(125, at(3, 20, 30), 'AUTO', null),
  seed(124, at(4, 20, 30), 'AUTO', 412),
  seed(123, at(5, 20, 30), 'AUTO', 410),
  seed(122, at(5, 6, 10), 'MANUAL', 409),
  seed(121, at(6, 20, 30), 'AUTO', 408),
];

const SEED_SCHEDULE: BackupSchedule = {
  enabled: true,
  time: '02:00',
  retentionDays: 30,
  storageLocation: 'LOCAL',
  notifyOnFailure: true,
};

const SEED_GENERAL: GeneralSettings = {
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
};

let securityMock: SecuritySettings = {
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
};

function loadBackups(): BackupRecord[] {
  const stored = readMock(KEYS.backups, seedBackups);
  const now = Date.now();
  let changed = false;

  const settled = stored.map((backup): BackupRecord => {
    if (backup.status !== 'RUNNING' || now - Date.parse(backup.createdAt) < RUN_MS) return backup;

    changed = true;
    return { ...backup, status: 'SUCCESS', sizeBytes: 421 * MB };
  });

  if (changed) writeMock(KEYS.backups, settled);
  return settled;
}

/** The saved general settings, or the seed. An empty value saved by an older app start counts as none. */
function loadGeneral(): GeneralSettings {
  const stored = readMock<GeneralSettings | null>(KEYS.general, () => null);
  if (stored && typeof stored === 'object') return stored;
  const seeded = { ...SEED_GENERAL };
  writeMock(KEYS.general, seeded);
  return seeded;
}

const loadSchedule = (): BackupSchedule => readMock(KEYS.schedule, () => ({ ...SEED_SCHEDULE }));

function newBackup(existing: BackupRecord[], type: BackupType, status: BackupStatus, sizeBytes: number | null): BackupRecord {
  const id = Math.max(...existing.map((backup) => backup.id)) + 1;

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

function nextRun(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const now = new Date();
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hours, minutes) - COMPANY_UTC_OFFSET_MINUTES * 60_000,
  );

  if (candidate <= now) candidate.setUTCDate(candidate.getUTCDate() + 1);
  return candidate.toISOString();
}

export const mockBackend: BackupBackend = {
  fetchBackups: async ({ filters, page, pageSize }) => {
    await mockDelay();

    const matches = loadBackups().filter((backup) => !filters.type || backup.type === filters.type);
    const start = (page - 1) * pageSize;

    return { items: matches.slice(start, start + pageSize), page, pageSize, totalItems: matches.length };
  },

  fetchBackupSummary: async () => {
    await mockDelay();

    const backups = loadBackups();
    const schedule = loadSchedule();
    const finished = backups.filter((backup) => backup.status !== 'RUNNING');
    const successful = backups.filter((backup) => backup.status === 'SUCCESS');

    return {
      lastBackupAt: finished[0]?.createdAt ?? null,
      lastBackupStatus: finished[0]?.status ?? null,
      nextBackupAt: schedule.enabled ? nextRun(schedule.time) : null,
      retentionDays: schedule.retentionDays,
      oldestBackupAt: successful[successful.length - 1]?.createdAt ?? null,
      storageUsedBytes: successful.reduce((total, backup) => total + (backup.sizeBytes ?? 0), 0),
      storageLimitBytes: 50 * GB,
    };
  },

  runBackup: async () => {
    await mockDelay();

    const backups = loadBackups();
    if (backups.some((backup) => backup.status === 'RUNNING')) throw new MockApiError('OPERATION_IN_PROGRESS', 409);

    const running = newBackup(backups, 'MANUAL', 'RUNNING', null);
    writeMock(KEYS.backups, [running, ...backups]);

    return running;
  },

  restoreBackup: async (id, { password, confirmation }) => {
    await mockDelay();

    const backups = loadBackups();
    if (backups.some((backup) => backup.status === 'RUNNING')) throw new MockApiError('OPERATION_IN_PROGRESS', 409);

    const target = backups.find((backup) => backup.id === id);
    if (!target || target.status !== 'SUCCESS') throw new MockApiError('BACKUP_NOT_RESTORABLE', 409);
    if (confirmation !== RESTORE_CONFIRMATION) throw new MockApiError('INVALID_CONFIRMATION', 400);
    if (password !== MOCK_ADMIN_PASSWORD) throw new MockApiError('INVALID_PASSWORD', 403);

    writeMock(KEYS.backups, [newBackup(backups, 'SAFETY', 'SUCCESS', 421 * MB), ...backups]);
  },

  backupDownloadUrl: (id) => `data:text/plain;charset=utf-8,${encodeURIComponent(`Mock backup ${backupCode(id)}`)}`,

  fetchBackupSchedule: async () => {
    await mockDelay();
    return loadSchedule();
  },

  saveBackupSchedule: async (value) => {
    await mockDelay();
    writeMock(KEYS.schedule, value);
    return { ...value };
  },

  fetchSettings: async <S extends SettingsSection>(section: S) => {
    await mockDelay();

    const value = section === 'general' ? loadGeneral() : { ...securityMock };
    return value as SystemSettings[S];
  },

  saveSettings: async <S extends SettingsSection>(section: S, value: SystemSettings[S]) => {
    await mockDelay();

    if (section === 'general') writeMock(KEYS.general, value);
    else securityMock = { ...(value as SecuritySettings) };

    return value;
  },
};