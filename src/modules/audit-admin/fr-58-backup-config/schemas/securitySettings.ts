import type { SecuritySettings } from '../types/backupConfig';
import type { FieldError } from './backupSchedule';

export const SECURITY_RANGES = {
  sessionTimeoutMinutes: { min: 5, max: 480 },
  maxFailedLogins: { min: 3, max: 10 },
  lockoutMinutes: { min: 1, max: 1440 },
  passwordMinLength: { min: 8, max: 64 },
  passwordExpiryDays: { min: 30, max: 365 },
  passwordHistoryCount: { min: 0, max: 24 },
} as const;

type NumberField = keyof typeof SECURITY_RANGES;

const NUMBER_FIELDS = Object.keys(SECURITY_RANGES) as NumberField[];

export type SecurityForm = Record<NumberField, string> &
  Pick<
    SecuritySettings,
    | 'requireUppercase'
    | 'requireNumber'
    | 'requireSpecialChar'
    | 'mfaForAdmins'
    | 'mfaForAll'
  >;

export type SecurityErrors = Partial<Record<keyof SecurityForm, FieldError>>;

export const toSecurityForm = (settings: SecuritySettings): SecurityForm => ({
  sessionTimeoutMinutes: String(settings.sessionTimeoutMinutes),
  maxFailedLogins: String(settings.maxFailedLogins),
  lockoutMinutes: String(settings.lockoutMinutes),
  passwordMinLength: String(settings.passwordMinLength),
  passwordExpiryDays: String(settings.passwordExpiryDays),
  passwordHistoryCount: String(settings.passwordHistoryCount),
  requireUppercase: settings.requireUppercase,
  requireNumber: settings.requireNumber,
  requireSpecialChar: settings.requireSpecialChar,
  mfaForAdmins: settings.mfaForAdmins,
  mfaForAll: settings.mfaForAll,
});

export const toSecurity = (form: SecurityForm): SecuritySettings => {
  const numericSettings: Pick<SecuritySettings, NumberField> = {
    sessionTimeoutMinutes: Number(form.sessionTimeoutMinutes),
    maxFailedLogins: Number(form.maxFailedLogins),
    lockoutMinutes: Number(form.lockoutMinutes),
    passwordMinLength: Number(form.passwordMinLength),
    passwordExpiryDays: Number(form.passwordExpiryDays),
    passwordHistoryCount: Number(form.passwordHistoryCount),
  };

  return {
    ...form,
    ...numericSettings,
  };
};

export function validateSecurity(form: SecurityForm): SecurityErrors {
  const errors: SecurityErrors = {};

  for (const field of NUMBER_FIELDS) {
    const { min, max } = SECURITY_RANGES[field];
    const value = Number(form[field]);

    if (
      form[field].trim() === '' ||
      !Number.isInteger(value) ||
      value < min ||
      value > max
    ) {
      errors[field] = {
        key: 'backupConfig.validation.range',
        params: { min, max },
      };
    }
  }

  return errors;
}