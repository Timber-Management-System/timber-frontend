/**
 * FR-28 form validation. A validation library is not decided yet (docs/decisions/), so these are plain
 * functions. Errors are stable codes (repo convention: they become i18n keys later, WR-08);
 * `getValidationMessage` turns a code into the English text shown under a field.
 */
import type { FormErrors, InspectionFormData, WizardStep } from '../types';
import { parseNumber, validateAffected } from '../utils/inspection-helpers';

export type ValidationCode =
  | 'required'
  | 'selectRequired'
  | 'date.invalid'
  | 'quantity.positive'
  | 'volume.positive'
  | 'grade.required'
  | 'affected.invalid'
  | 'affected.negative'
  | 'affected.exceedsQuantity'
  | 'affected.exceedsVolume';

const VALIDATION_MESSAGES: Record<ValidationCode, string> = {
  required: 'This field is required.',
  selectRequired: 'Please select an option.',
  'date.invalid': 'Enter a valid inspection date.',
  'quantity.positive': 'Quantity must be a number greater than 0.',
  'volume.positive': 'Volume must be a number greater than 0.',
  'grade.required': 'Select a quality grade to continue.',
  'affected.invalid': 'Enter a valid number.',
  'affected.negative': 'The value cannot be negative.',
  'affected.exceedsQuantity': 'Affected quantity cannot exceed the inspected quantity.',
  'affected.exceedsVolume': 'Affected volume cannot exceed the inspected volume.',
};

export function getValidationMessage(code: string | undefined): string | undefined {
  if (!code) return undefined;
  return VALIDATION_MESSAGES[code as ValidationCode] ?? code;
}

/** True for a real calendar date written as yyyy-mm-dd. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const isBlank = (value: string) => value.trim() === '';

function validateInformationStep(form: InspectionFormData): FormErrors {
  const errors: FormErrors = {};
  if (isBlank(form.inspectionId)) errors.inspectionId = 'required';
  if (!isValidIsoDate(form.inspectionDate)) errors.inspectionDate = 'date.invalid';
  if (isBlank(form.inspector)) errors.inspector = 'selectRequired';
  if (isBlank(form.productionOrderId)) errors.productionOrderId = 'selectRequired';
  if (isBlank(form.productionBatchId)) errors.productionBatchId = 'selectRequired';
  if (isBlank(form.timberBatchId)) errors.timberBatchId = 'required';
  if (isBlank(form.species)) errors.species = 'selectRequired';
  if (isBlank(form.timberType)) errors.timberType = 'selectRequired';
  if (isBlank(form.dimensions)) errors.dimensions = 'required';
  if (isBlank(form.storageLocation)) errors.storageLocation = 'selectRequired';

  const quantity = parseNumber(form.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) errors.quantity = 'quantity.positive';
  const volume = parseNumber(form.volume);
  if (!Number.isFinite(volume) || volume <= 0) errors.volume = 'volume.positive';
  return errors;
}

function validateAssessmentStep(form: InspectionFormData): FormErrors {
  // Every checklist row always holds a result, so only the manual grade can be missing.
  return form.grade === null ? { grade: 'grade.required' } : {};
}

function validateDefectsStep(form: InspectionFormData): FormErrors {
  const errors: FormErrors = {};
  const affectedQuantity = parseNumber(form.affectedQuantity);
  const affectedVolume = parseNumber(form.affectedVolume);
  const result = validateAffected(
    affectedQuantity,
    affectedVolume,
    parseNumber(form.quantity),
    parseNumber(form.volume),
  );
  if (result.quantityError === 'invalid') errors.affectedQuantity = 'affected.invalid';
  else if (result.quantityError === 'negative') errors.affectedQuantity = 'affected.negative';
  else if (result.quantityError === 'exceeds') errors.affectedQuantity = 'affected.exceedsQuantity';
  if (result.volumeError === 'invalid') errors.affectedVolume = 'affected.invalid';
  else if (result.volumeError === 'negative') errors.affectedVolume = 'affected.negative';
  else if (result.volumeError === 'exceeds') errors.affectedVolume = 'affected.exceedsVolume';
  return errors;
}

export function validateStep(step: WizardStep, form: InspectionFormData): FormErrors {
  if (step === 1) return validateInformationStep(form);
  if (step === 2) return validateAssessmentStep(form);
  return validateDefectsStep(form);
}

/** Validates every step. `firstInvalidStep` tells the wizard where to send the user. */
export function validateAll(form: InspectionFormData): { errors: FormErrors; firstInvalidStep: WizardStep | null } {
  const steps: WizardStep[] = [1, 2, 3];
  let errors: FormErrors = {};
  let firstInvalidStep: WizardStep | null = null;
  for (const step of steps) {
    const stepErrors = validateStep(step, form);
    if (Object.keys(stepErrors).length > 0) {
      errors = { ...errors, ...stepErrors };
      firstInvalidStep ??= step;
    }
  }
  return { errors, firstInvalidStep };
}
