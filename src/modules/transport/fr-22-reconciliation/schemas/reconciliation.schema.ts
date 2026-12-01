import { fail, pass } from '@/business-rules/rule-result';

import type {
  Br11Evaluation,
  ConfirmArrivalInput,
  LogCheckpointInput,
  SubmitReconciliationInput,
  TripLogItem,
  TripMetrics,
} from '../types/reconciliation.types';

/** Default BR-11 transport tolerance thresholds. */
export const BR11_MAX_MISSING_LOGS = 0;
export const BR11_MAX_VOLUME_VARIANCE_PCT = 0.5;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes loaded, received, and variance counts & volumes for a trip's log manifest.
 */
export function computeTripMetrics(logs: TripLogItem[]): TripMetrics {
  let loadedVolume = 0;
  let receivedVolume = 0;
  const missingLogs: TripLogItem[] = [];
  const matchedLogs: TripLogItem[] = [];

  for (const log of logs) {
    loadedVolume += log.volumeM3;
    if (log.received) {
      receivedVolume += log.volumeM3;
      matchedLogs.push(log);
    } else {
      missingLogs.push(log);
    }
  }

  const loadedCount = logs.length;
  const receivedCount = matchedLogs.length;
  const missingCount = loadedCount - receivedCount;
  const loadedVolumeM3 = round2(loadedVolume);
  const receivedVolumeM3 = round2(receivedVolume);
  const varianceVolumeM3 = round2(loadedVolumeM3 - receivedVolumeM3);

  return {
    loadedCount,
    receivedCount,
    missingCount,
    loadedVolumeM3,
    receivedVolumeM3,
    varianceVolumeM3,
    missingLogs,
    matchedLogs,
  };
}

/**
 * BR-11 Transport Tolerance check:
 * Loaded vs received difference over tolerance triggers an investigation.
 */
export function evaluateBr11Tolerance(
  logs: TripLogItem[],
  maxMissingLogs = BR11_MAX_MISSING_LOGS,
  maxVolumeVariancePct = BR11_MAX_VOLUME_VARIANCE_PCT,
): Br11Evaluation {
  const metrics = computeTripMetrics(logs);
  const varianceVolumePct =
    metrics.loadedVolumeM3 > 0 ? round2((metrics.varianceVolumeM3 / metrics.loadedVolumeM3) * 100) : 0;
  const missingLogIds = metrics.missingLogs.map((l) => l.logId);

  const countExceeded = metrics.missingCount > maxMissingLogs;
  const volumeExceeded = varianceVolumePct > maxVolumeVariancePct;

  if (countExceeded || volumeExceeded) {
    return {
      withinTolerance: false,
      missingCount: metrics.missingCount,
      varianceVolumeM3: metrics.varianceVolumeM3,
      varianceVolumePct,
      missingLogIds,
      maxMissingLogs,
      maxVolumeVariancePct,
      ruleResult: fail('BR-11', 'TRANSPORT_TOLERANCE_EXCEEDED', 'fr22.br11.failTitle', {
        missing: metrics.missingCount,
        volumeM3: metrics.varianceVolumeM3,
        pct: varianceVolumePct,
      }),
    };
  }

  return {
    withinTolerance: true,
    missingCount: metrics.missingCount,
    varianceVolumeM3: metrics.varianceVolumeM3,
    varianceVolumePct,
    missingLogIds,
    maxMissingLogs,
    maxVolumeVariancePct,
    ruleResult: pass(),
  };
}

export function validateCheckpointPass(input: LogCheckpointInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.officerName.trim()) {
    errors.officerName = 'validation.required';
  }
  if (input.note && input.note.trim().length > 240) {
    errors.note = 'validation.tooLong';
  }
  return errors;
}

export function validateConfirmArrival(input: ConfirmArrivalInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.tripId.trim()) {
    errors.tripId = 'validation.required';
  }
  if (!input.sawmillReceiver.trim()) {
    errors.sawmillReceiver = 'validation.required';
  }
  if (input.odometerKm && input.odometerKm.trim()) {
    const num = Number(input.odometerKm.trim());
    if (!Number.isFinite(num) || num < 0) {
      errors.odometerKm = 'fr22.dialog.arr.odometerError';
    }
  }
  return errors;
}

export function validateReconciliationSubmit(
  input: SubmitReconciliationInput,
  evaluation: Br11Evaluation,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!evaluation.withinTolerance) {
    const note = (input.investigationNote ?? '').trim();
    if (!note) {
      errors.investigationNote = 'fr22.br11.noteRequiredError';
    } else if (note.length < 10) {
      errors.investigationNote = 'fr22.br11.noteMinLengthError';
    }
  }
  return errors;
}
