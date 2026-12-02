/**
 * Equipment usage form: values, validation and conversion to the API input.
 * No validation library is chosen yet (docs/decisions/), so these are plain functions.
 * Errors are i18n keys (+ params), never English text.
 */
import type {
  EquipmentCondition,
  EquipmentType,
  EquipmentUsage,
  EquipmentUsageInput,
} from '../types/equipment-usage.types';
import { hoursBetween, timeToMinutes, todayIso } from '../utils/time';

import { required, tooLong, type FieldErrors } from './common';

export { hasErrors, type FieldError, type FieldErrors } from './common';

/** Everything is a string while the user is typing. */
export interface EquipmentUsageFormValues {
  usageDate: string;
  workOrderRef: string;
  equipmentType: EquipmentType | '';
  equipmentCode: string;
  operatorName: string;
  startTime: string;
  endTime: string;
  fuelLitres: string;
  condition: EquipmentCondition | '';
  notes: string;
}

export const LIMITS = {
  equipmentCode: 30,
  operatorName: 80,
  notes: 500,
  fuelLitres: 2000,
} as const;

export function emptyEquipmentUsageForm(): EquipmentUsageFormValues {
  return {
    usageDate: todayIso(),
    workOrderRef: '',
    equipmentType: '',
    equipmentCode: '',
    operatorName: '',
    startTime: '',
    endTime: '',
    fuelLitres: '',
    condition: 'GOOD',
    notes: '',
  };
}

export function equipmentUsageToForm(record: EquipmentUsage): EquipmentUsageFormValues {
  return {
    usageDate: record.usageDate,
    workOrderRef: record.workOrderRef,
    equipmentType: record.equipmentType,
    equipmentCode: record.equipmentCode,
    operatorName: record.operatorName,
    startTime: record.startTime,
    endTime: record.endTime,
    fuelLitres: record.fuelLitres === null ? '' : String(record.fuelLitres),
    condition: record.condition,
    notes: record.notes,
  };
}

export function validateEquipmentUsage(
  values: EquipmentUsageFormValues,
  today: string = todayIso(),
): FieldErrors<EquipmentUsageFormValues> {
  const errors: FieldErrors<EquipmentUsageFormValues> = {};

  if (!values.usageDate) errors.usageDate = required();
  else if (values.usageDate > today) errors.usageDate = { key: 'validation.futureDate' };

  if (!values.workOrderRef) errors.workOrderRef = required();
  if (!values.equipmentType) errors.equipmentType = required();

  const code = values.equipmentCode.trim();
  if (!code) errors.equipmentCode = required();
  else if (code.length > LIMITS.equipmentCode) errors.equipmentCode = tooLong(LIMITS.equipmentCode);

  const operator = values.operatorName.trim();
  if (!operator) errors.operatorName = required();
  else if (operator.length > LIMITS.operatorName) errors.operatorName = tooLong(LIMITS.operatorName);

  if (timeToMinutes(values.startTime) === null) errors.startTime = required();
  if (timeToMinutes(values.endTime) === null) errors.endTime = required();
  else if (!errors.startTime && hoursBetween(values.startTime, values.endTime) === null) {
    errors.endTime = { key: 'validation.endBeforeStart' };
  }

  const fuel = values.fuelLitres.trim();
  if (fuel) {
    const n = Number(fuel);
    if (!Number.isFinite(n)) errors.fuelLitres = { key: 'validation.notANumber' };
    else if (n < 0) errors.fuelLitres = { key: 'validation.negative' };
    else if (n > LIMITS.fuelLitres)
      errors.fuelLitres = { key: 'validation.tooLarge', params: { max: LIMITS.fuelLitres } };
  }

  if (!values.condition) errors.condition = required();

  const notes = values.notes.trim();
  if (notes.length > LIMITS.notes) errors.notes = tooLong(LIMITS.notes);
  else if (values.condition === 'BREAKDOWN' && !notes) errors.notes = { key: 'validation.breakdownNotes' };

  return errors;
}

/** Call only after validateEquipmentUsage returned no errors. */
export function formToEquipmentUsageInput(values: EquipmentUsageFormValues): EquipmentUsageInput {
  const fuel = values.fuelLitres.trim();
  return {
    usageDate: values.usageDate,
    workOrderRef: values.workOrderRef,
    equipmentType: values.equipmentType as EquipmentType,
    equipmentCode: values.equipmentCode.trim().toUpperCase(),
    operatorName: values.operatorName.trim(),
    startTime: values.startTime,
    endTime: values.endTime,
    fuelLitres: fuel ? Number(fuel) : null,
    condition: values.condition as EquipmentCondition,
    notes: values.notes.trim(),
  };
}
