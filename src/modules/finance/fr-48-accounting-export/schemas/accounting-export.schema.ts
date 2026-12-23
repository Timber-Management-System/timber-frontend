import type { AccountingConnectionConfig, AccountMapping, AccountMappingInput } from '../types/accounting-export.types';

export type ValidationErrors<K extends string> = Partial<Record<K, string>>;

export type ConnectionField = 'scopes' | 'periodStart' | 'periodEnd';
export type MappingField = 'systemItem' | 'accountCode' | 'accountName';

export const SYSTEM_ITEM_MAX = 80;
export const ACCOUNT_NAME_MAX = 100;
const ACCOUNT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{1,19}$/;
const UNSAFE_FORMULA_PREFIX = /^[=+\-@\t\r]/;
const MAX_PERIOD_DAYS = 366;
const MS_PER_DAY = 86_400_000;

export function validateConnectionConfig(config: AccountingConnectionConfig): ValidationErrors<ConnectionField> {
  const errors: ValidationErrors<ConnectionField> = {};

  if (config.scopes.length === 0) {
    errors.scopes = 'accountingExport.validation.selectScope';
  }

  if (!config.periodStart) {
    errors.periodStart = 'accountingExport.validation.required';
  }

  if (!config.periodEnd) {
    errors.periodEnd = 'accountingExport.validation.required';
  }

  if (config.periodStart && config.periodEnd) {
    const start = Date.parse(`${config.periodStart}T00:00:00Z`);
    const end = Date.parse(`${config.periodEnd}T00:00:00Z`);
    if (Number.isNaN(start)) {
      errors.periodStart = 'accountingExport.validation.invalidDate';
    } else if (Number.isNaN(end)) {
      errors.periodEnd = 'accountingExport.validation.invalidDate';
    } else if (end < start) {
      errors.periodEnd = 'accountingExport.validation.periodOrder';
    } else if (Math.round((end - start) / MS_PER_DAY) > MAX_PERIOD_DAYS) {
      errors.periodEnd = 'accountingExport.validation.periodTooLong';
    }
  }

  return errors;
}

export function validateAccountMapping(
  input: AccountMappingInput,
  existing: AccountMapping[],
  editingId?: string,
): ValidationErrors<MappingField> {
  const errors: ValidationErrors<MappingField> = {};
  const item = input.systemItem.trim();
  const code = input.accountCode.trim();
  const name = input.accountName.trim();

  if (!item) {
    errors.systemItem = 'accountingExport.validation.required';
  } else if (item.length > SYSTEM_ITEM_MAX) {
    errors.systemItem = 'accountingExport.validation.systemItemMax';
  } else if (UNSAFE_FORMULA_PREFIX.test(item)) {
    errors.systemItem = 'accountingExport.validation.unsafeFormulaPrefix';
  } else {
    const normalizedItem = item.toLowerCase();
    const duplicateItem = existing.some(
      (m) => m.id !== editingId && m.systemItem.trim().toLowerCase() === normalizedItem,
    );
    if (duplicateItem) {
      errors.systemItem = 'accountingExport.validation.duplicateSystemItem';
    }
  }

  if (!code) {
    errors.accountCode = 'accountingExport.validation.required';
  } else if (!ACCOUNT_CODE_PATTERN.test(code)) {
    errors.accountCode = 'accountingExport.validation.accountCodeFormat';
  } else {
    const normalized = code.toLowerCase();
    const duplicate = existing.some((m) => m.id !== editingId && m.accountCode.trim().toLowerCase() === normalized);
    if (duplicate) {
      errors.accountCode = 'accountingExport.validation.duplicateCode';
    }
  }

  if (!name) {
    errors.accountName = 'accountingExport.validation.required';
  } else if (name.length > ACCOUNT_NAME_MAX) {
    errors.accountName = 'accountingExport.validation.accountNameMax';
  } else if (UNSAFE_FORMULA_PREFIX.test(name)) {
    errors.accountName = 'accountingExport.validation.unsafeFormulaPrefix';
  }

  return errors;
}

export function hasErrors<K extends string>(errors: ValidationErrors<K>): boolean {
  return Object.keys(errors).length > 0;
}
