/**
 * FR-05 form validation. Errors are i18n keys (WR-08). The backend repeats every check.
 * Steps follow S-02.3: Permit details → Site & species → Quota → Review.
 */
import { checkNotProtectedSpecies } from '../../../../business-rules/br-02-protected-species/index.ts';
import { hasTooManyDecimals, roundM3 } from '../../../../business-rules/br-01-permit-quota/index.ts';
import { checkDocumentNotExpired } from '../../../../business-rules/br-06-expired-licence-block/index.ts';

import type {
  FellingPermit,
  FellingPermitFormValues,
  FellingPermitInput,
  PermitFormOptions,
} from '../types/felling-permit.types.ts';

export type FieldErrors = Partial<Record<keyof FellingPermitFormValues, string>>;
type Field = keyof FellingPermitFormValues;

export const STEP_FIELDS: Field[][] = [
  ['permitNo', 'licenceNo', 'issuedBy', 'validFrom', 'validUntil'],
  ['site', 'lots', 'species'],
  ['quotaType', 'quotaM3', 'quotaTrees', 'speciesQuotas'],
  [],
];

/** A draft needs only the permit number, so officers can start from the paper copy and finish later. */
export const DRAFT_FIELDS: Field[] = ['permitNo'];

const PERMIT_NO = /^[A-Z]{2,4}-\d{4}-\d{3,4}$/;

export const emptyValues = (): FellingPermitFormValues => ({
  permitNo: '',
  licenceNo: '',
  issuedBy: '',
  validFrom: '',
  validUntil: '',
  site: '',
  lots: [],
  species: [],
  quotaType: 'VOLUME',
  quotaM3: '',
  quotaTrees: '',
  speciesQuotas: {},
  notes: '',
});

export function valuesFromPermit(p: FellingPermit): FellingPermitFormValues {
  return {
    permitNo: p.permitNo,
    licenceNo: p.licenceNo,
    issuedBy: p.issuedBy,
    validFrom: p.validFrom,
    validUntil: p.validUntil,
    site: p.site,
    lots: p.lots,
    species: p.species,
    quotaType: p.quotaType,
    quotaM3: p.quotaM3 ? String(p.quotaM3) : '',
    quotaTrees: p.quotaTrees ? String(p.quotaTrees) : '',
    speciesQuotas: Object.fromEntries(p.speciesQuotas.map((s) => [s.species, String(s.quotaM3)])),
    notes: p.notes ?? '',
  };
}

const positive = (text: string) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

export function sumSpeciesQuotas(values: FellingPermitFormValues): number {
  return roundM3(values.species.reduce((sum, s) => sum + (Number(values.speciesQuotas[s]) || 0), 0));
}

export function validatePermit(
  values: FellingPermitFormValues,
  options: PermitFormOptions | null,
  today: string,
  fields: Field[] = STEP_FIELDS.flat(),
): FieldErrors {
  const errors: FieldErrors = {};
  const checks = (f: Field) => fields.includes(f);

  if (checks('permitNo')) {
    if (!values.permitNo.trim()) errors.permitNo = 'validation.required';
    else if (!PERMIT_NO.test(values.permitNo.trim().toUpperCase()))
      errors.permitNo = 'fellingPermit.validation.permitNoFormat';
  }
  if (checks('licenceNo')) {
    const licence = options?.licences.find((l) => l.licenceNo === values.licenceNo);
    if (!values.licenceNo) errors.licenceNo = 'validation.required';
    else if (
      licence &&
      !checkDocumentNotExpired({ documentRef: licence.licenceNo, expiresOn: licence.expiresOn, onDate: today }).ok
    ) {
      errors.licenceNo = 'fellingPermit.errors.LICENCE_EXPIRED';
    } else if (licence && values.validUntil && values.validUntil > licence.expiresOn) {
      errors.licenceNo = 'fellingPermit.errors.LICENCE_ENDS_BEFORE_PERMIT';
    }
  }
  if (checks('issuedBy') && !values.issuedBy) errors.issuedBy = 'validation.required';
  if (checks('validFrom') && !values.validFrom) errors.validFrom = 'validation.required';
  if (checks('validUntil')) {
    if (!values.validUntil) errors.validUntil = 'validation.required';
    else if (values.validFrom && values.validUntil < values.validFrom)
      errors.validUntil = 'fellingPermit.validation.endBeforeStart';
    else if (values.validUntil < today) errors.validUntil = 'fellingPermit.validation.alreadyExpired';
  }
  if (checks('site') && !values.site) errors.site = 'validation.required';
  if (checks('lots') && values.lots.length === 0) errors.lots = 'fellingPermit.validation.pickLot';
  if (checks('species')) {
    if (values.species.length === 0) errors.species = 'fellingPermit.validation.pickSpecies';
    const banned = values.species.find(
      (s) => !checkNotProtectedSpecies({ species: s, protectedSpecies: options?.protectedSpecies ?? [] }).ok,
    );
    if (banned) errors.species = 'fellingPermit.errors.SPECIES_PROTECTED';
  }
  if (checks('quotaM3')) {
    const quota = positive(values.quotaM3);
    if (quota === null) errors.quotaM3 = 'validation.positiveNumber';
    else if (hasTooManyDecimals(quota)) errors.quotaM3 = 'fellingPermit.validation.decimals';
  }
  if (checks('quotaTrees') && values.quotaType === 'TREES') {
    const trees = Number(values.quotaTrees);
    if (!Number.isInteger(trees) || trees <= 0) errors.quotaTrees = 'validation.positiveInteger';
  }
  if (checks('speciesQuotas') && values.species.length > 1) {
    const quota = positive(values.quotaM3);
    const missing = values.species.some((s) => positive(values.speciesQuotas[s] ?? '') === null);
    if (missing) errors.speciesQuotas = 'fellingPermit.validation.speciesQuotaMissing';
    else if (quota !== null && sumSpeciesQuotas(values) !== roundM3(quota)) {
      errors.speciesQuotas = 'fellingPermit.validation.speciesQuotaSum';
    }
  }
  return errors;
}

export const firstStepWithError = (errors: FieldErrors) =>
  STEP_FIELDS.findIndex((fields) => fields.some((f) => errors[f]));

export function toPermitInput(values: FellingPermitFormValues): FellingPermitInput {
  const quota = Number(values.quotaM3);
  return {
    permitNo: values.permitNo.trim().toUpperCase(),
    licenceNo: values.licenceNo,
    issuedBy: values.issuedBy,
    validFrom: values.validFrom,
    validUntil: values.validUntil,
    site: values.site,
    lots: values.lots,
    species: values.species,
    quotaType: values.quotaType,
    quotaM3: Number.isFinite(quota) && quota > 0 ? roundM3(quota) : undefined,
    quotaTrees: values.quotaType === 'TREES' && values.quotaTrees ? Number(values.quotaTrees) : undefined,
    speciesQuotas:
      values.species.length === 1
        ? [{ species: values.species[0], quotaM3: Number.isFinite(quota) ? roundM3(quota) : 0 }]
        : values.species.map((s) => ({ species: s, quotaM3: roundM3(Number(values.speciesQuotas[s]) || 0) })),
    notes: values.notes.trim() || undefined,
  };
}
