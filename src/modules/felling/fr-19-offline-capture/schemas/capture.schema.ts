/**
 * Validation for the three capture forms. Pure functions; errors are i18n keys (WR-08) with params.
 * They run on the device, so a field team gets the message before the entry is saved offline.
 * The backend checks again when the entry syncs.
 */
import type {
  CaptureSpecies,
  FellingLogFormValues,
  GpsFix,
  LogTagFormValues,
  TreeSurveyFormValues,
} from '../types/offline-capture.types';
import { toNumber } from '../utils/volume';

/** An i18n key plus its params. */
export interface ErrorText {
  key: string;
  params?: Record<string, string | number>;
}

export const LIMITS = {
  girthCm: { min: 10, max: 2000 },
  heightM: { min: 1, max: 80 },
  lengthM: { min: 0.5, max: 30 },
} as const;

const REQUIRED: ErrorText = { key: 'validation.required' };
const ID_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,19}$/;

function numberError(text: string, { min, max }: { min: number; max: number }): ErrorText | undefined {
  if (!text.trim()) return REQUIRED;
  const value = toNumber(text);
  if (!Number.isFinite(value)) return { key: 'offlineCapture.errors.number' };
  if (value < min || value > max) return { key: 'offlineCapture.errors.range', params: { min, max } };
  return undefined;
}

function idError(text: string): ErrorText | undefined {
  if (!text.trim()) return REQUIRED;
  if (!ID_PATTERN.test(text.trim().toUpperCase())) return { key: 'offlineCapture.errors.idFormat' };
  return undefined;
}

/** Drops the keys that have no error, so `Object.keys(errors).length` tells if the form is valid. */
function compact<T>(errors: Partial<Record<keyof T, ErrorText | undefined>>): Partial<Record<keyof T, ErrorText>> {
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) as Partial<Record<keyof T, ErrorText>>;
}

export function validateTreeSurvey(
  values: TreeSurveyFormValues,
  gps: GpsFix | null,
): Partial<Record<keyof TreeSurveyFormValues | 'gps', ErrorText>> {
  return compact<TreeSurveyFormValues & { gps: unknown }>({
    siteId: values.siteId ? undefined : REQUIRED,
    speciesCode: values.speciesCode ? undefined : REQUIRED,
    girthCm: numberError(values.girthCm, LIMITS.girthCm),
    heightM: numberError(values.heightM, LIMITS.heightM),
    gps: gps ? undefined : { key: 'offlineCapture.errors.gpsRequired' },
  });
}

export function validateFellingLog(
  values: FellingLogFormValues,
  species: CaptureSpecies[],
): Partial<Record<keyof FellingLogFormValues, ErrorText>> {
  const picked = species.find((s) => s.code === values.speciesCode);
  return compact<FellingLogFormValues>({
    siteId: values.siteId ? undefined : REQUIRED,
    logId: idError(values.logId),
    treeId: idError(values.treeId),
    // BR-02: a protected species can never be felled.
    speciesCode: !values.speciesCode
      ? REQUIRED
      : picked?.protectedSpecies
        ? { key: 'offlineCapture.errors.protectedSpecies' }
        : undefined,
    lengthM: numberError(values.lengthM, LIMITS.lengthM),
    midGirthCm: numberError(values.midGirthCm, LIMITS.girthCm),
  });
}

export function validateLogTag(values: LogTagFormValues): Partial<Record<keyof LogTagFormValues, ErrorText>> {
  return compact<LogTagFormValues>({
    siteId: values.siteId ? undefined : REQUIRED,
    logId: idError(values.logId),
    tagCode: idError(values.tagCode),
    treeId: idError(values.treeId),
  });
}
