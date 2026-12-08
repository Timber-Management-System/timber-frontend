import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-14: yield % + wastage % = 100 %, in the same unit (m³) and on the same bark basis (BR-15).
 *
 *   Yield %   = output m³ / input m³ x 100
 *   Wastage % = (input m³ - output m³) / input m³ x 100
 * Both are rounded to one decimal; wastage is derived from the rounded yield so they always add to 100.
 */
const round1 = (value: number) => Math.round(value * 10) / 10;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function yieldPercent(inputM3: number, outputM3: number): number {
  if (!(inputM3 > 0)) return 0;
  return round1((outputM3 / inputM3) * 100);
}

export function wastagePercent(inputM3: number, outputM3: number): number {
  if (!(inputM3 > 0)) return 0;
  return round1(100 - yieldPercent(inputM3, outputM3));
}

export function yieldAndWastage(inputM3: number, outputM3: number) {
  return {
    yieldPercent: yieldPercent(inputM3, outputM3),
    wastagePercent: wastagePercent(inputM3, outputM3),
    wastageM3: round3(Math.max(0, inputM3 - outputM3)),
  };
}

export function checkYieldWastage({ inputM3, outputM3 }: { inputM3: number; outputM3: number }): RuleResult {
  if (!(inputM3 > 0) || !(outputM3 >= 0)) return fail('BR-14', 'INVALID_VOLUME', 'rules.br14.invalidVolume');
  if (round3(outputM3) > round3(inputM3)) {
    return fail('BR-14', 'OUTPUT_EXCEEDS_INPUT', 'rules.br14.outputExceedsInput', {
      input: round3(inputM3),
      output: round3(outputM3),
    });
  }
  return pass();
}
