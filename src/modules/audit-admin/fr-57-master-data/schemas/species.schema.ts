/**
 * Species form rules. Error values are i18n keys (WR-08): show them with t(error).
 */
import type { Species, SpeciesFormValues, SpeciesInput } from '../types/species.types';

export type FieldErrors = Partial<Record<keyof SpeciesFormValues, string>>;

export const CODE_PATTERN = /^[A-Z0-9]{2,6}$/;
export const NAME_MAX = 80;

/** TODO (phase 2): read the grade names from the grade rules list instead of this fixed list. */
export const GRADE_OPTIONS = ['A', 'B', 'C', 'Reject'];
/** TODO (phase 3): trade groups become a master data list of their own. */
export const TRADE_GROUPS = ['Hardwood – class 1', 'Hardwood – class 2', 'Softwood', 'Plantation'];
/** i18n key for each trade group (the stored value stays English). Show with t(tradeGroupKey(group)). */
const TRADE_GROUP_KEYS: Record<string, string> = {
  'Hardwood – class 1': 'masterData.species.tradeGroup.hardwood1',
  'Hardwood – class 2': 'masterData.species.tradeGroup.hardwood2',
  Softwood: 'masterData.species.tradeGroup.softwood',
  Plantation: 'masterData.species.tradeGroup.plantation',
};
export const tradeGroupKey = (group: string): string =>
  TRADE_GROUP_KEYS[group] ?? 'masterData.species.tradeGroup.other';

export function emptySpeciesValues(): SpeciesFormValues {
  return {
    code: '',
    scientificName: '',
    nameEn: '',
    nameSi: '',
    nameTa: '',
    tradeGroup: '',
    airDryDensity: '',
    yieldTargetPct: '',
    allowedGrades: ['A', 'B', 'C', 'Reject'],
    protectedSpecies: false,
    specialPermit: false,
    legalReference: '',
  };
}

export function valuesFromSpecies(s: Species): SpeciesFormValues {
  return {
    code: s.code,
    scientificName: s.scientificName ?? '',
    nameEn: s.nameEn,
    nameSi: s.nameSi ?? '',
    nameTa: s.nameTa ?? '',
    tradeGroup: s.tradeGroup ?? '',
    airDryDensity: s.airDryDensity === undefined ? '' : String(s.airDryDensity),
    yieldTargetPct: s.yieldTargetPct === undefined ? '' : String(s.yieldTargetPct),
    allowedGrades: s.allowedGrades,
    protectedSpecies: s.protectedSpecies,
    specialPermit: s.specialPermit,
    legalReference: s.legalReference ?? '',
  };
}

/** `needCode` is false on the detail page, where the code is read-only. */
export function validateSpecies(values: SpeciesFormValues, needCode = true): FieldErrors {
  const errors: FieldErrors = {};
  if (needCode) {
    if (!values.code.trim()) errors.code = 'validation.required';
    else if (!CODE_PATTERN.test(values.code.trim().toUpperCase())) errors.code = 'masterData.species.errors.codeFormat';
  }
  if (!values.nameEn.trim()) errors.nameEn = 'validation.required';
  else if (values.nameEn.trim().length > NAME_MAX) errors.nameEn = 'validation.tooLong';
  if (!values.tradeGroup) errors.tradeGroup = 'validation.required';

  for (const field of ['airDryDensity', 'yieldTargetPct'] as const) {
    const text = values[field].trim();
    if (!text) continue;
    const n = Number(text);
    if (!Number.isFinite(n) || n <= 0 || (field === 'yieldTargetPct' && n > 100)) {
      errors[field] = field === 'yieldTargetPct' ? 'masterData.species.errors.percent' : 'validation.positiveNumber';
    }
  }
  return errors;
}

export function toSpeciesInput(values: SpeciesFormValues): SpeciesInput {
  const num = (text: string) => (text.trim() ? Number(text) : undefined);
  return {
    code: values.code.trim().toUpperCase(),
    scientificName: values.scientificName.trim(),
    nameEn: values.nameEn.trim(),
    nameSi: values.nameSi.trim(),
    nameTa: values.nameTa.trim(),
    tradeGroup: values.tradeGroup,
    airDryDensity: num(values.airDryDensity),
    yieldTargetPct: num(values.yieldTargetPct),
    allowedGrades: values.allowedGrades,
    protectedSpecies: values.protectedSpecies,
    specialPermit: values.specialPermit,
    legalReference: values.legalReference.trim() || undefined,
  };
}
