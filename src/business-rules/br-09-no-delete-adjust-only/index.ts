import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-09: permit-linked records can't be deleted, only corrected by a logged adjustment.
 *
 * The app never offers Delete (permissions.ts never grants "D"). A correction keeps the original
 * record, stores what changed and why, and goes to the audit log (FR-03).
 */
export const ADJUSTMENT_REASON_MIN = 10;

export function checkDeleteNotAllowed(recordRef: string): RuleResult {
  return fail('BR-09', 'DELETE_NOT_ALLOWED', 'rules.br09.deleteNotAllowed', { reference: recordRef });
}

/** An adjustment needs a real reason (at least ADJUSTMENT_REASON_MIN characters). */
export function checkAdjustmentReason(reason: string): RuleResult {
  if (reason.trim().length < ADJUSTMENT_REASON_MIN) {
    return fail('BR-09', 'REASON_REQUIRED', 'rules.br09.reasonRequired', { min: ADJUSTMENT_REASON_MIN });
  }
  return pass();
}

export interface Adjustment<T> {
  field: keyof T & string;
  from: T[keyof T];
  to: T[keyof T];
}

/** Lists the fields that differ between the original and the corrected record (for the audit trail). */
export function diffForAdjustment<T extends object>(original: T, corrected: T): Adjustment<T>[] {
  return (Object.keys(corrected) as (keyof T & string)[])
    .filter((key) => JSON.stringify(original[key]) !== JSON.stringify(corrected[key]))
    .map((field) => ({ field, from: original[field], to: corrected[field] }));
}
