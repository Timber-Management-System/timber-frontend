/** FR-10 · register / edit site validation, per step. Errors are i18n keys (show them with t(error)). */
import type { SiteLot, SiteLotFormValues, SiteLotInput } from '../types/site-lot.types';

export type SiteLotErrors = Partial<Record<keyof SiteLotFormValues, string>>;
type Field = keyof SiteLotFormValues;

/**
 * The fields on each step of the form popup: (1) Site details, (2) Location, (3) Review.
 * "Continue" checks only the current step; the review step has none.
 */
export const STEP_FIELDS: Field[][] = [
  ['siteName', 'lotNumber', 'district', 'gnDivision', 'owner', 'ownershipType', 'area', 'permit', 'accessNotes'],
  ['latitude', 'longitude'],
  [],
];

function isPositiveNumber(value: string): boolean {
  return value.trim() !== '' && Number(value) > 0;
}

function isInRange(value: string, limit: number): boolean {
  return value.trim() !== '' && !Number.isNaN(Number(value)) && Math.abs(Number(value)) <= limit;
}

/**
 * `others` = every other site/lot, used to stop the same site + lot being registered twice.
 * `fields` = only check these (one step); leave out to check everything.
 */
export function validateSiteLot(
  values: SiteLotFormValues,
  others: SiteLot[],
  fields: Field[] = STEP_FIELDS.flat(),
): SiteLotErrors {
  const errors: SiteLotErrors = {};
  const checks = (field: Field) => fields.includes(field);

  if (checks('siteName') && !values.siteName.trim()) errors.siteName = 'validation.required';
  if (checks('lotNumber')) {
    const site = values.siteName.trim().toLowerCase();
    const lot = values.lotNumber.trim().toLowerCase();
    if (!lot) errors.lotNumber = 'validation.required';
    else if (others.some((s) => s.siteName.trim().toLowerCase() === site && s.lotNumber.trim().toLowerCase() === lot))
      errors.lotNumber = 'siteLot.errors.duplicate';
  }
  if (checks('district') && !values.district) errors.district = 'validation.required';
  if (checks('owner') && !values.owner.trim()) errors.owner = 'validation.required';
  if (checks('area') && !isPositiveNumber(values.area)) errors.area = 'validation.positiveNumber';
  if (checks('latitude') && !isInRange(values.latitude, 90)) errors.latitude = 'siteLot.errors.latitude';
  if (checks('longitude') && !isInRange(values.longitude, 180)) errors.longitude = 'siteLot.errors.longitude';
  return errors;
}

/** The step that holds the first error, so the form can jump there. -1 if none. */
export function firstStepWithError(errors: SiteLotErrors): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

export function toSiteLotInput(values: SiteLotFormValues): SiteLotInput {
  return {
    siteName: values.siteName.trim(),
    lotNumber: values.lotNumber.trim(),
    district: values.district,
    gnDivision: values.gnDivision.trim(),
    owner: values.owner.trim(),
    ownershipType: values.ownershipType,
    area: Number(values.area),
    permit: values.permit,
    accessNotes: values.accessNotes.trim(),
    latitude: Number(values.latitude),
    longitude: Number(values.longitude),
  };
}

export function toFormValues(site: SiteLot | null): SiteLotFormValues {
  return {
    siteName: site?.siteName ?? '',
    lotNumber: site?.lotNumber ?? '',
    district: site?.district ?? '',
    gnDivision: site?.gnDivision ?? '',
    owner: site?.owner ?? '',
    ownershipType: site?.ownershipType ?? 'STATE',
    area: site ? String(site.area) : '',
    permit: site?.permit ?? '',
    accessNotes: site?.accessNotes ?? '',
    latitude: site ? String(site.latitude) : '',
    longitude: site ? String(site.longitude) : '',
  };
}
