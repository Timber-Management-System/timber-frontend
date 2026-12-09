import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-15: every volume states under-bark or over-bark, and input and output use the same basis
 * (FR-17, FR-24, FR-26, FR-51). Comparing an over-bark log with under-bark sawn timber would
 * inflate wastage, so mixed bases are refused instead of converted.
 */
export const BARK_BASES = ['UNDER_BARK', 'OVER_BARK'] as const;
export type BarkBasis = (typeof BARK_BASES)[number];

export function isBarkBasis(value: unknown): value is BarkBasis {
  return typeof value === 'string' && (BARK_BASES as readonly string[]).includes(value);
}

export function checkBarkBasisStated(basis: unknown): RuleResult {
  return isBarkBasis(basis) ? pass() : fail('BR-15', 'BASIS_MISSING', 'rules.br15.basisMissing');
}

export function checkSameBarkBasis(input: { inputBasis: unknown; outputBasis: unknown }): RuleResult {
  const stated = checkBarkBasisStated(input.inputBasis);
  if (!stated.ok) return stated;
  const out = checkBarkBasisStated(input.outputBasis);
  if (!out.ok) return out;
  if (input.inputBasis !== input.outputBasis) {
    return fail('BR-15', 'BASIS_MISMATCH', 'rules.br15.basisMismatch', {
      input: String(input.inputBasis),
      output: String(input.outputBasis),
    });
  }
  return pass();
}
