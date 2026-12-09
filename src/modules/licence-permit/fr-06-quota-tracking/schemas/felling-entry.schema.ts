import {
  checkPermitQuota,
  hasTooManyDecimals,
  remainingQuota,
} from '../../../../business-rules/br-01-permit-quota/index.ts';
import { checkDocumentNotExpired } from '../../../../business-rules/br-06-expired-licence-block/index.ts';
import type { QuotaPermit } from '../types/quota.types.ts';

/** Raw form values: everything is a string until it is validated. */
export interface FellingFormValues {
  permitId: string;
  species: string;
  fellingDate: string;
  logCount: string;
  volumeM3: string;
}

export type FellingFormErrors = Partial<Record<keyof FellingFormValues, string>>;

/** Parses a quantity typed by a person. Returns NaN for anything that is not a plain number. */
export function parseQuantity(raw: string): number {
  const text = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return Number.NaN;
  return Number(text);
}

/** How the live preview should look for the current input. */
export type QuotaPreview =
  | { state: 'idle' }
  | { state: 'invalid' }
  | { state: 'allowed'; availableM3: number; requestedM3: number; afterM3: number }
  | { state: 'blocked'; availableM3: number; requestedM3: number; deficitM3: number; exhausted: boolean };

export function previewQuota(permit: QuotaPermit | undefined, rawVolume: string): QuotaPreview {
  if (!permit || rawVolume.trim() === '') return { state: 'idle' };
  const requested = parseQuantity(rawVolume);
  if (!Number.isFinite(requested) || requested <= 0 || hasTooManyDecimals(requested)) return { state: 'invalid' };
  const available = Math.max(0, remainingQuota(permit.allocatedM3, permit.usedM3));
  const result = checkPermitQuota({ allocatedM3: permit.allocatedM3, usedM3: permit.usedM3, requestedM3: requested });
  if (result.ok) {
    return {
      state: 'allowed',
      availableM3: available,
      requestedM3: requested,
      afterM3: Math.round((available - requested) * 1000) / 1000,
    };
  }
  return {
    state: 'blocked',
    availableM3: available,
    requestedM3: requested,
    deficitM3: Math.round((requested - available) * 1000) / 1000,
    exhausted: result.code === 'QUOTA_EXHAUSTED',
  };
}

/** Field-level validation. Quota is NOT a field error: it is shown by the preview and blocks submit. */
export function validateFellingForm(
  values: FellingFormValues,
  permit: QuotaPermit | undefined,
  today: string,
): FellingFormErrors {
  const errors: FellingFormErrors = {};

  if (!values.permitId || !permit) errors.permitId = 'Select a felling permit.';
  else if (permit.status !== 'ACTIVE') errors.permitId = 'This permit is not active. Felling cannot be recorded.';

  if (!values.species) errors.species = 'Select the timber species.';
  else if (permit && !permit.species.includes(values.species))
    errors.species = 'This species is not on the selected permit.';

  if (!values.fellingDate) errors.fellingDate = 'Enter the felling date.';
  else if (values.fellingDate > today) errors.fellingDate = 'The felling date cannot be in the future.';
  else if (permit && values.fellingDate < permit.validFrom)
    errors.fellingDate = 'The permit was not valid on this date.';
  else if (permit) {
    const valid = checkDocumentNotExpired({
      documentRef: permit.reference,
      expiresOn: permit.validUntil,
      onDate: values.fellingDate,
    });
    if (!valid.ok) errors.fellingDate = `Permit ${permit.reference} had expired on this date.`;
  }

  const logs = values.logCount.trim();
  if (!/^\d+$/.test(logs) || Number(logs) < 1) errors.logCount = 'Enter a whole number of logs (1 or more).';
  else if (Number(logs) > 10_000) errors.logCount = 'That number of logs looks wrong. Check and try again.';

  const volume = parseQuantity(values.volumeM3);
  if (values.volumeM3.trim() === '') errors.volumeM3 = 'Enter the volume to fell.';
  else if (!Number.isFinite(volume)) errors.volumeM3 = 'Enter a number, for example 12.5.';
  else if (volume <= 0) errors.volumeM3 = 'The volume must be greater than zero.';
  else if (hasTooManyDecimals(volume)) errors.volumeM3 = 'Use at most 3 decimal places.';

  return errors;
}

/** Final gate before the request is sent. The server repeats every one of these checks. */
export function canSubmitFelling(values: FellingFormValues, permit: QuotaPermit | undefined, today: string): boolean {
  if (Object.keys(validateFellingForm(values, permit, today)).length > 0) return false;
  return previewQuota(permit, values.volumeM3).state === 'allowed';
}
