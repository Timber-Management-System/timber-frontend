import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-11: a loaded-vs-received difference over the tolerance triggers an investigation (FR-22, FR-24).
 *
 * Difference % = |loaded - received| / loaded x 100. The tolerance comes from configuration (FR-58).
 * Same unit (m³) and the same bark basis (BR-15) on both sides.
 */
export const DEFAULT_TOLERANCE_PERCENT = 2;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function transportDifference(loadedM3: number, receivedM3: number) {
  const differenceM3 = round3(receivedM3 - loadedM3);
  const percent = loadedM3 > 0 ? Math.round((Math.abs(differenceM3) / loadedM3) * 1000) / 10 : receivedM3 > 0 ? 100 : 0;
  return { differenceM3, percent };
}

export function checkTransportTolerance({
  loadedM3,
  receivedM3,
  tolerancePercent = DEFAULT_TOLERANCE_PERCENT,
}: {
  loadedM3: number;
  receivedM3: number;
  tolerancePercent?: number;
}): RuleResult {
  const { differenceM3, percent } = transportDifference(loadedM3, receivedM3);
  if (percent > tolerancePercent) {
    return fail('BR-11', 'BEYOND_TOLERANCE', 'rules.br11.beyondTolerance', {
      difference: differenceM3,
      percent,
      tolerance: tolerancePercent,
    });
  }
  return pass();
}
