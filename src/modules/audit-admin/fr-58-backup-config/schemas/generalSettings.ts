import type { GeneralSettings } from '../types/backupConfig';
import type { FieldError } from './backupSchedule';

export const CURRENCIES = ['LKR', 'USD', 'EUR'] as const;
export const DATE_FORMATS = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'] as const;
export const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

const LIMITS = { companyName: 120, registrationNo: 40, phone: 30, email: 120, address: 250 } as const;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type GeneralErrors = Partial<Record<keyof GeneralSettings, FieldError>>;

const isValidTimeZone = (zone: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false; 
  }
};

export function validateGeneral(settings: GeneralSettings): GeneralErrors {
  const errors: GeneralErrors = {};

  const checkText = (field: keyof typeof LIMITS, mandatory: boolean) => {
    const value = settings[field].trim();

    if (mandatory && !value) errors[field] = { key: 'validation.required' };
    else if (value.length > LIMITS[field]) errors[field] = { key: 'validation.tooLong', params: { max: LIMITS[field] } };
  };

  checkText('companyName', true);
  checkText('registrationNo', false);
  checkText('phone', true);
  checkText('email', true);
  checkText('address', false);

  if (!errors.email && !EMAIL_PATTERN.test(settings.email.trim())) errors.email = { key: 'validation.email' };
  if (!isValidTimeZone(settings.timeZone.trim())) errors.timeZone = { key: 'backupConfig.validation.timeZone' };

  return errors;
}

export const normalizeGeneral = (settings: GeneralSettings): GeneralSettings => ({
  ...settings,
  companyName: settings.companyName.trim(),
  registrationNo: settings.registrationNo.trim(),
  phone: settings.phone.trim(),
  email: settings.email.trim(),
  address: settings.address.trim(),
  timeZone: settings.timeZone.trim(),
});