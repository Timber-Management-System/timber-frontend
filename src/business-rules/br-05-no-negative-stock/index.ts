import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-05: stock can't go negative; sell only available stock (FR-29, FR-31, FR-32, FR-36, FR-38, FR-41).
 *
 * Available = on hand - reserved. Quantities are rounded to 3 decimals (m³ to the litre) so
 * floating-point noise never decides the result. The backend repeats the check in the same
 * transaction that moves the stock.
 */
const round3 = (value: number) => Math.round(value * 1000) / 1000;

export function availableStock(onHand: number, reserved = 0): number {
  return Math.max(0, round3(onHand - reserved));
}

export function checkNoNegativeStock({ available, requested }: { available: number; requested: number }): RuleResult {
  if (!Number.isFinite(requested) || requested <= 0) {
    return fail('BR-05', 'INVALID_QUANTITY', 'rules.br05.invalidQuantity');
  }
  if (round3(requested) > round3(available)) {
    return fail('BR-05', 'STOCK_WOULD_GO_NEGATIVE', 'rules.br05.stockNegative', {
      available: round3(available),
      requested: round3(requested),
      shortBy: round3(requested - available),
    });
  }
  return pass();
}

/** Stock adjustment (+ or -): the new balance may not drop below zero. */
export function checkAdjustment({ onHand, change }: { onHand: number; change: number }): RuleResult {
  if (!Number.isFinite(change) || change === 0) return fail('BR-05', 'INVALID_QUANTITY', 'rules.br05.invalidQuantity');
  if (round3(onHand + change) < 0) {
    return fail('BR-05', 'STOCK_WOULD_GO_NEGATIVE', 'rules.br05.stockNegative', {
      available: round3(onHand),
      requested: round3(-change),
      shortBy: round3(-(onHand + change)),
    });
  }
  return pass();
}
