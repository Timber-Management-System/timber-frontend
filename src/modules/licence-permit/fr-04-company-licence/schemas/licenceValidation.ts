
import type {
  CompanyLicence,
  CompanyLicenceFormData,
} from "../types/companyLicence";

// Validation error types
export type LicenceValidationErrors = Partial<
  Record<keyof CompanyLicenceFormData, string>
>;

// Validation result
export interface LicenceValidationResult {
  isValid: boolean;
  errors: LicenceValidationErrors;
}

// Normalize licence number
export function normalizeLicenceNumber(
  licenceNumber: string
): string {
  return licenceNumber.trim().toUpperCase();
}

// Check whether a date is valid
function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// Validate company licence form
export function validateCompanyLicence(
  data: CompanyLicenceFormData,
  licences: CompanyLicence[] = [],
  currentLicenceId?: string
): LicenceValidationResult {

  const errors: LicenceValidationErrors = {};

  const licenceNumber = normalizeLicenceNumber(
    data.licenceNumber
  );

  // Validate licence number
  if (!licenceNumber) {
    errors.licenceNumber =
      "Licence number is required.";
  } else {

    const duplicateExists = licences.some(
      (licence) =>
        licence.id !== currentLicenceId &&
        normalizeLicenceNumber(
          licence.licenceNumber
        ) === licenceNumber
    );

    if (duplicateExists) {
      errors.licenceNumber =
        "This licence number already exists.";
    }
  }

  // Validate licence type
  if (!data.licenceType.trim()) {
    errors.licenceType =
      "Licence type is required.";
  }

  // Validate issuing authority
  if (!data.issuingAuthority.trim()) {
    errors.issuingAuthority =
      "Issuing authority is required.";
  }

  // Validate issue date
  if (!data.issueDate) {
    errors.issueDate =
      "Issue date is required.";
  } else if (!isValidDate(data.issueDate)) {
    errors.issueDate =
      "Please enter a valid issue date.";
  }

  // Validate expiry date
  if (!data.expiryDate) {
    errors.expiryDate =
      "Expiry date is required.";
  } else if (!isValidDate(data.expiryDate)) {
    errors.expiryDate =
      "Please enter a valid expiry date.";
  }

  // Validate date range
  if (
    !errors.issueDate &&
    !errors.expiryDate &&
    data.expiryDate < data.issueDate
  ) {
    errors.expiryDate =
      "Expiry date cannot be before the issue date.";
  }

  // Return validation result
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
