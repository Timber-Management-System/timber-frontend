import type { ReconciliationPayload, StockTakeRecord } from '../types/stockTake.types';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateReconciliation(
  record: StockTakeRecord,
  payload: ReconciliationPayload
): ValidationResult {
  const errors: Record<string, string> = {};

  if (record.physicalVolumeM3 < 0) {
    errors.physicalVolumeM3 = 'stockTake.validation.negativeStock';
  }

  if (!payload.auditNote.trim()) {
    errors.auditNote = 'stockTake.validation.auditNoteRequired';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
