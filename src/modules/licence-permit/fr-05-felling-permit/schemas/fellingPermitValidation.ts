
import type {
  FellingPermit,
  FellingPermitFormData,
} from "../types/fellingPermit";

export type PermitValidationErrors = Partial<
  Record<keyof FellingPermitFormData, string>
>;

export interface PermitValidationResult {
  isValid: boolean;
  errors: PermitValidationErrors;
}

// Normalize permit number
export function normalizePermitNumber(
  permitNumber: string
): string {
  return permitNumber.trim().toUpperCase();
}

// Calculate total permitted volume
export function calculateTotalVolume(
  species: FellingPermitFormData["species"]
): number {
  return species.reduce(
    (total, item) => total + item.permittedVolume,
    0
  );
}

// Validate date format and calendar date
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

// Validate felling permit form data
// Return translation keys for validation errors
export function validateFellingPermit(
  data: FellingPermitFormData,
  existingPermits: FellingPermit[] = [],
  editingPermitId?: string
): PermitValidationResult {
  const errors: PermitValidationErrors = {};

  const permitNumber = normalizePermitNumber(
    data.permitNumber
  );

  // 1. Permit number validation
  if (!permitNumber) {
    errors.permitNumber =
      "fr05.validation.permitNumberRequired";
  } else {
    const duplicate = existingPermits.some(
      (permit) =>
        normalizePermitNumber(permit.permitNumber) ===
          permitNumber &&
        permit.id !== editingPermitId
    );

    if (duplicate) {
      errors.permitNumber =
        "fr05.validation.duplicatePermitNumber";
    }
  }

  // 2. Site validation
  if (!data.siteId.trim()) {
    errors.siteId =
      "fr05.validation.siteRequired";
  }

  if (!data.siteName.trim()) {
    errors.siteName =
      "fr05.validation.siteNameRequired";
  }

  // 3. Species validation
  if (data.species.length === 0) {
    errors.species =
      "fr05.validation.speciesRequired";
  } else {
    const speciesNames = data.species.map(
      (item) =>
        item.speciesName.trim().toLowerCase()
    );

    const hasEmptySpecies = speciesNames.some(
      (name) => !name
    );

    const hasDuplicateSpecies =
      new Set(speciesNames).size !==
      speciesNames.length;

    const hasInvalidVolume = data.species.some(
      (item) =>
        !Number.isFinite(item.permittedVolume) ||
        item.permittedVolume <= 0
    );

    if (hasEmptySpecies) {
      errors.species =
        "fr05.validation.invalidSpecies";
    } else if (hasDuplicateSpecies) {
      errors.species =
        "fr05.validation.duplicateSpecies";
    } else if (hasInvalidVolume) {
      errors.species =
        "fr05.validation.invalidVolume";
    } else if (
      !Number.isFinite(
        calculateTotalVolume(data.species)
      )
    ) {
      errors.species =
        "fr05.validation.invalidTotalVolume";
    }
  }

  // 4. Issuing authority validation
  if (!data.issuingAuthority.trim()) {
    errors.issuingAuthority =
      "fr05.validation.authorityRequired";
  }

  // 5. Issue date validation
  if (!data.issueDate) {
    errors.issueDate =
      "fr05.validation.issueDateRequired";
  } else if (!isValidDate(data.issueDate)) {
    errors.issueDate =
      "fr05.validation.invalidIssueDate";
  }

  // 6. Expiry date validation
  if (!data.expiryDate) {
    errors.expiryDate =
      "fr05.validation.expiryDateRequired";
  } else if (!isValidDate(data.expiryDate)) {
    errors.expiryDate =
      "fr05.validation.invalidExpiryDate";
  }

  // 7. Date range validation
  if (
    !errors.issueDate &&
    !errors.expiryDate &&
    data.expiryDate < data.issueDate
  ) {
    errors.expiryDate =
      "fr05.validation.invalidDateRange";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
