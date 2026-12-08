/**
 * FR-16 · Felled tree form checks and the volume formula. Returns i18n keys (t(error)).
 * Only relative imports (BR-13), so the tests run with `node --test`. The backend checks the same rules.
 */
import { huberVolume } from '../../../../business-rules/br-13-volume-method/index.ts';
import type { FelledTree, FelledTreeFormValues, FelledTreeInput } from '../types/felled-trees.types';

export type FelledTreeErrors = Partial<Record<keyof FelledTreeFormValues, string>>;

/** BR-09: a correction needs a reason of at least this many characters (same as ADJUSTMENT_REASON_MIN). */
export const REASON_MIN = 10;
export const MAX_LENGTH_M = 60;
export const MAX_DIAMETER_CM = 400;
export const MAX_LOGS = 30;
/** Standard log length used to suggest how many logs a stem gives. */
export const LOG_LENGTH_M = 4;

/** Stem volume in m³ by Huber (BR-13: mid diameter × length), 0 until both sizes are given. */
export function stemVolume(lengthM: number, diameterCm: number): number {
  if (!(lengthM > 0) || !(diameterCm > 0)) return 0;
  return huberVolume(diameterCm, lengthM);
}

export const suggestedLogs = (lengthM: number) => (lengthM > 0 ? Math.max(1, Math.ceil(lengthM / LOG_LENGTH_M)) : 1);

/**
 * @param today company date "YYYY-MM-DD": a felling cannot be dated in the future.
 * @param correcting true when editing an existing record (a reason is then required, BR-09).
 */
export function validateFelledTree(values: FelledTreeFormValues, today: string, correcting: boolean): FelledTreeErrors {
  const errors: FelledTreeErrors = {};
  if (!values.fellingDate) errors.fellingDate = 'validation.required';
  else if (values.fellingDate > today) errors.fellingDate = 'felledTrees.error.future';
  if (!values.siteLotId) errors.siteLotId = 'validation.required';
  if (!values.treeRecordId) errors.treeRecordId = 'validation.required';
  if (!values.teamId) errors.teamId = 'validation.required';
  if (!values.coordinator) errors.coordinator = 'validation.required';

  const length = Number(values.actualLength);
  if (values.actualLength.trim() === '') errors.actualLength = 'validation.required';
  else if (!(length > 0) || length > MAX_LENGTH_M) errors.actualLength = 'felledTrees.error.length';
  const diameter = Number(values.actualDiameter);
  if (values.actualDiameter.trim() === '') errors.actualDiameter = 'validation.required';
  else if (!(diameter > 0) || diameter > MAX_DIAMETER_CM) errors.actualDiameter = 'felledTrees.error.diameter';
  const logs = Number(values.logCount);
  if (values.logCount.trim() === '') errors.logCount = 'validation.required';
  else if (!Number.isInteger(logs) || logs < 1 || logs > MAX_LOGS) errors.logCount = 'felledTrees.error.logs';

  if (correcting && values.reason.trim().length < REASON_MIN) errors.reason = 'felledTrees.error.reason';
  return errors;
}

export function toFormValues(record: FelledTree | null, today: string): FelledTreeFormValues {
  return {
    fellingDate: record?.fellingDate ?? today,
    workOrderId: record?.workOrderId ?? '',
    siteLotId: record?.siteLotId ?? '',
    treeRecordId: record?.treeRecordId ?? '',
    teamId: record?.teamId ?? '',
    coordinator: record?.coordinator ?? '',
    actualLength: record ? String(record.actualLength) : '',
    actualDiameter: record ? String(record.actualDiameter) : '',
    logCount: record ? String(record.logCount) : '',
    remarks: record?.remarks ?? '',
    reason: '',
  };
}

export function toInput(values: FelledTreeFormValues): FelledTreeInput {
  return {
    fellingDate: values.fellingDate,
    workOrderId: values.workOrderId,
    treeRecordId: values.treeRecordId,
    teamId: values.teamId,
    coordinator: values.coordinator,
    actualLength: Number(values.actualLength),
    actualDiameter: Number(values.actualDiameter),
    logCount: Number(values.logCount),
    remarks: values.remarks.trim(),
  };
}

/** What a correction changed, for the history ("Length (m): 12.5 → 12.8"). Keys are i18n keys. */
export function describeChanges(
  before: Pick<
    FelledTree,
    'fellingDate' | 'teamId' | 'coordinator' | 'actualLength' | 'actualDiameter' | 'logCount' | 'remarks'
  >,
  after: FelledTreeInput,
): { key: string; from: string; to: string }[] {
  const pairs: [string, unknown, unknown][] = [
    ['felledTrees.field.fellingDate', before.fellingDate, after.fellingDate],
    ['felledTrees.field.team', before.teamId, after.teamId],
    ['felledTrees.field.coordinator', before.coordinator, after.coordinator],
    ['felledTrees.field.length', before.actualLength, after.actualLength],
    ['felledTrees.field.diameter', before.actualDiameter, after.actualDiameter],
    ['felledTrees.field.logs', before.logCount, after.logCount],
    ['felledTrees.field.remarks', before.remarks, after.remarks],
  ];
  return pairs
    .filter(([, a, b]) => String(a ?? '') !== String(b ?? ''))
    .map(([key, a, b]) => ({ key, from: String(a ?? '') || '—', to: String(b ?? '') || '—' }));
}
