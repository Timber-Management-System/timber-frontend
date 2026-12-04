import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-01: no felling without an approved, valid permit with quota left (FR-06).
 *
 * These are EARLY checks so the user gets a clear message before submitting. The backend always
 * has the final say and must repeat the check inside the same database transaction that saves
 * the felling record (otherwise two people could spend the last of the quota at the same time).
 *
 * All volumes are cubic metres. Values are rounded to 3 decimals so floating-point noise
 * (0.1 + 0.2) never decides whether a record is accepted.
 */
export const roundM3 = (value: number): number => Math.round(value * 1000) / 1000;

/** Remaining Quota = Allocated Quota - Used Quota (can be negative if the data is inconsistent). */
export function remainingQuota(allocatedM3: number, usedM3: number): number {
  return roundM3(allocatedM3 - usedM3);
}

/**
 * Utilization % = Used / Allocated x 100, to one decimal place.
 * Zero (or invalid) allocation never divides by zero: 0 % when nothing is used, 100 % otherwise.
 */
export function utilizationPercent(allocatedM3: number, usedM3: number): number {
  if (!Number.isFinite(allocatedM3) || !Number.isFinite(usedM3)) return 0;
  if (allocatedM3 <= 0) return usedM3 > 0 ? 100 : 0;
  return Math.round((usedM3 / allocatedM3) * 1000) / 10;
}

/** True when the quantity has more than 3 decimal places (m3 is stored to the litre). */
export function hasTooManyDecimals(value: number): boolean {
  return roundM3(value) !== value;
}

export interface PermitQuotaCheckInput {
  allocatedM3: number;
  usedM3: number;
  requestedM3: number;
}

export function checkPermitQuota({ allocatedM3, usedM3, requestedM3 }: PermitQuotaCheckInput): RuleResult {
  if (!Number.isFinite(requestedM3) || requestedM3 <= 0) {
    return fail('BR-01', 'INVALID_QUANTITY', 'rules.br01.invalidQuantity');
  }
  const available = Math.max(0, remainingQuota(allocatedM3, usedM3));
  if (available <= 0) {
    return fail('BR-01', 'QUOTA_EXHAUSTED', 'rules.br01.quotaExhausted', { available: 0, requested: requestedM3 });
  }
  if (roundM3(requestedM3) > available) {
    return fail('BR-01', 'QUOTA_EXCEEDED', 'rules.br01.quotaExceeded', {
      available,
      requested: roundM3(requestedM3),
      deficit: roundM3(requestedM3 - available),
    });
  }
  return pass();
}
