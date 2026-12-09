/** FR-14 · Replanting form rules. Pure functions so they can be tested with `node --test`. */
import type { ReplantingFormValues, ReplantingRecord } from '../types/replanting.types.ts';

export type FieldErrors = Partial<Record<keyof ReplantingFormValues, string>>;

export const TREE_MAX = 10000;
export const REASON_MIN = 10;

/** Native species used for replanting. TODO: read from master data (FR-57). */
export const REPLANT_SPECIES = ['Teak', 'Mahogany', 'Hora', 'Nadun', 'Jak', 'Kumbuk', 'Mee', 'Domba'];

const wholeNumber = (value: string) => /^\d+$/.test(value.trim());

export function validateReplanting(values: ReplantingFormValues, today: string, editing: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.plantingDate) errors.plantingDate = 'validation.required';
  if (!values.siteLotId) errors.siteLotId = 'validation.required';
  if (!values.species) errors.species = 'validation.required';
  if (!values.teamId) errors.teamId = 'validation.required';
  if (!values.supervisor) errors.supervisor = 'validation.required';
  if (!values.status) errors.status = 'validation.required';

  const count = Number(values.treeCount);
  if (!wholeNumber(values.treeCount) || count < 1 || count > TREE_MAX) errors.treeCount = 'replanting.error.treeCount';

  // Done work cannot be in the future; planned work cannot be in the past (when it is new).
  if (values.plantingDate && values.status !== 'PLANNED' && values.plantingDate > today) {
    errors.plantingDate = 'replanting.error.futureDone';
  }
  if (values.plantingDate && values.status === 'PLANNED' && !editing && values.plantingDate < today) {
    errors.plantingDate = 'replanting.error.pastPlanned';
  }

  if (values.survivingCount.trim() !== '') {
    if (values.status !== 'COMPLETED') errors.survivingCount = 'replanting.error.survivalOnlyCompleted';
    else if (!wholeNumber(values.survivingCount) || Number(values.survivingCount) > count) {
      errors.survivingCount = 'replanting.error.surviving';
    }
    if (!values.lastCheckDate) errors.lastCheckDate = 'validation.required';
  }
  if (values.lastCheckDate) {
    if (values.lastCheckDate > today) errors.lastCheckDate = 'replanting.error.futureCheck';
    else if (values.plantingDate && values.lastCheckDate < values.plantingDate) {
      errors.lastCheckDate = 'replanting.error.checkBeforePlanting';
    }
  }
  if (editing && values.reason.trim().length < REASON_MIN) errors.reason = 'replanting.error.reason';
  return errors;
}

/** Survival rate in %, or null before the first check. */
export function survivalRate(record: Pick<ReplantingRecord, 'treeCount' | 'survivingCount'>): number | null {
  if (record.survivingCount === null || record.treeCount <= 0) return null;
  return Math.round((record.survivingCount / record.treeCount) * 100);
}

export function toFormValues(record?: ReplantingRecord): ReplantingFormValues {
  return {
    plantingDate: record?.plantingDate ?? '',
    siteLotId: record?.siteLotId ?? '',
    species: record?.species ?? '',
    treeCount: record ? String(record.treeCount) : '',
    survivingCount: record?.survivingCount === null || !record ? '' : String(record.survivingCount),
    lastCheckDate: record?.lastCheckDate ?? '',
    teamId: record?.teamId ?? '',
    supervisor: record?.supervisor ?? '',
    notes: record?.notes ?? '',
    status: record?.status ?? 'PLANNED',
    reason: '',
  };
}
