/**
 * FR-04 form checks (pure, no React). Messages are i18n keys under `licences.error.*`.
 * The backend repeats every check.
 */
import type { CompanyLicenceFormData } from '../types/companyLicence';

export type LicenceValidationErrors = Partial<Record<keyof CompanyLicenceFormData | 'reason', string>>;

export const MIN_REASON = 10;

const normalise = (n: string) => n.trim().toUpperCase();

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Checks a new licence or a correction (`reason` is required for a correction, BR-09). */
export function validateLicence(
  data: CompanyLicenceFormData,
  existingNumbers: { id: string; licenceNumber: string }[],
  options: { currentId?: string; reason?: string; requireReason?: boolean } = {},
): LicenceValidationErrors {
  const errors: LicenceValidationErrors = {};
  const number = normalise(data.licenceNumber);
  if (!number) errors.licenceNumber = 'licences.error.numberRequired';
  else if (!/^[A-Z0-9][A-Z0-9/-]{2,29}$/.test(number)) errors.licenceNumber = 'licences.error.numberFormat';
  else if (existingNumbers.some((l) => l.id !== options.currentId && normalise(l.licenceNumber) === number)) {
    errors.licenceNumber = 'licences.error.duplicate';
  }
  if (!data.licenceType) errors.licenceType = 'licences.error.typeRequired';
  if (!data.issuingAuthority.trim()) errors.issuingAuthority = 'licences.error.authorityRequired';
  if (!data.issueDate) errors.issueDate = 'licences.error.issueRequired';
  else if (!isValidDate(data.issueDate)) errors.issueDate = 'licences.error.dateInvalid';
  if (!data.expiryDate) errors.expiryDate = 'licences.error.expiryRequired';
  else if (!isValidDate(data.expiryDate)) errors.expiryDate = 'licences.error.dateInvalid';
  if (!errors.issueDate && !errors.expiryDate && data.expiryDate <= data.issueDate) {
    errors.expiryDate = 'licences.error.expiryBeforeIssue';
  }
  if (data.remarks.length > 500) errors.remarks = 'licences.error.remarksLong';
  if (options.requireReason && (options.reason ?? '').trim().length < MIN_REASON)
    errors.reason = 'licences.error.reason';
  return errors;
}

/** Checks a renewal: new dates, later than the current expiry, with a reason. */
export function validateRenewal(
  input: { issueDate: string; expiryDate: string; reason: string },
  currentExpiry: string,
): LicenceValidationErrors {
  const errors: LicenceValidationErrors = {};
  if (!isValidDate(input.issueDate)) errors.issueDate = 'licences.error.issueRequired';
  if (!isValidDate(input.expiryDate)) errors.expiryDate = 'licences.error.expiryRequired';
  else if (input.expiryDate <= currentExpiry) errors.expiryDate = 'licences.error.renewalNotLater';
  else if (!errors.issueDate && input.expiryDate <= input.issueDate)
    errors.expiryDate = 'licences.error.expiryBeforeIssue';
  if (input.reason.trim().length < MIN_REASON) errors.reason = 'licences.error.reason';
  return errors;
}
