export const BACKUP_ERROR_CODES = [
  'INVALID_PASSWORD',
  'INVALID_CONFIRMATION',
  'BACKUP_NOT_RESTORABLE',
  'OPERATION_IN_PROGRESS',
  'VALIDATION_FAILED',
  'UNKNOWN',
] as const;
export type BackupErrorCode = (typeof BACKUP_ERROR_CODES)[number];

export class BackupApiError extends Error {
  constructor(
    readonly code: BackupErrorCode,
    readonly status?: number,
  ) {
    super(code);
    this.name = 'BackupApiError';
  }
}

export const errorCodeOf = (error: unknown): BackupErrorCode =>
  error instanceof BackupApiError ? error.code : 'UNKNOWN';

export const BACKUP_TYPES = ['AUTO', 'MANUAL', 'SAFETY'] as const;
export type BackupType = (typeof BACKUP_TYPES)[number];

export type BackupStatus = 'RUNNING' | 'SUCCESS' | 'FAILED';
export const BACKUP_PAGE_SIZE = 8;

export interface BackupRecord {
  id: number;
  code: string; 
  createdAt: string; 
  type: BackupType;
  status: BackupStatus;
  sizeBytes: number | null; 
  createdBy: string | null; 
  errorMessage: string | null; 
}

export interface BackupFilters {
  type?: BackupType;
}

export interface BackupListQuery {
  filters: BackupFilters;
  page: number;
  pageSize: number;
}

export interface BackupPage {
  items: BackupRecord[];
  page: number;
  pageSize: number;
  totalItems: number;
}

export interface BackupSummary {
  lastBackupAt: string | null;
  lastBackupStatus: BackupStatus | null;
  nextBackupAt: string | null; 
  retentionDays: number;
  oldestBackupAt: string | null;
  storageUsedBytes: number;
  storageLimitBytes: number;
}

// TODO: confirm the storage locations with the backend team.
export const STORAGE_LOCATIONS = ['LOCAL', 'CLOUD'] as const;
export type StorageLocation = (typeof STORAGE_LOCATIONS)[number];

export interface BackupSchedule {
  enabled: boolean;
  time: string; 
  retentionDays: number;
  storageLocation: StorageLocation;
  notifyOnFailure: boolean;
}

export const RESTORE_CONFIRMATION = 'RESTORE';

export interface RestoreRequest {
  password: string;
  confirmation: string;
}

export const LENGTH_UNITS = ['m', 'ft'] as const;
export const LANGUAGES = ['en', 'si', 'ta'] as const;

export interface GeneralSettings {
  companyName: string;
  registrationNo: string;
  phone: string;
  email: string;
  address: string;
  logoUrl: string | null;
  currency: string; 
  dateFormat: string;
  timeZone: string; 
  lengthUnit: (typeof LENGTH_UNITS)[number];
  language: (typeof LANGUAGES)[number]; 
  fiscalYearStartMonth: number;
}

export interface SecuritySettings {
  sessionTimeoutMinutes: number;
  maxFailedLogins: number;
  lockoutMinutes: number;
  passwordMinLength: number;
  passwordExpiryDays: number;
  passwordHistoryCount: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireSpecialChar: boolean;
  mfaForAdmins: boolean;
  mfaForAll: boolean;
}

export interface SystemSettings {
  general: GeneralSettings;
  security: SecuritySettings;
}

export type SettingsSection = keyof SystemSettings;

export interface BackupBackend {
  fetchBackups: (query: BackupListQuery) => Promise<BackupPage>;
  fetchBackupSummary: () => Promise<BackupSummary>;
  runBackup: () => Promise<BackupRecord>;
  restoreBackup: (id: number, request: RestoreRequest) => Promise<void>;
  backupDownloadUrl: (id: number) => string;
  fetchBackupSchedule: () => Promise<BackupSchedule>;
  saveBackupSchedule: (schedule: BackupSchedule) => Promise<BackupSchedule>;
  fetchSettings: <S extends SettingsSection>(section: S) => Promise<SystemSettings[S]>;
  saveSettings: <S extends SettingsSection>(section: S, value: SystemSettings[S]) => Promise<SystemSettings[S]>;
}