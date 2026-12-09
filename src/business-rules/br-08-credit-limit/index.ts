import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-08: no new dispatch (or order) for a customer over their credit limit without approval (FR-36, FR-38, FR-40).
 *
 * Exposure = outstanding invoices + orders not yet invoiced + the new amount.
 * A credit limit of 0 means "cash only": any credit needs approval. A customer on hold is always blocked.
 * Amounts are LKR, rounded to cents.
 */
const cents = (value: number) => Math.round(value * 100) / 100;

export interface CreditPosition {
  creditLimit: number;
  /** Unpaid invoice balance. */
  outstanding: number;
  /** Confirmed orders / dispatches not invoiced yet. */
  uninvoiced?: number;
}

export function creditExposure({ outstanding, uninvoiced = 0 }: CreditPosition, newAmount = 0): number {
  return cents(outstanding + uninvoiced + newAmount);
}

export function availableCredit(position: CreditPosition): number {
  return cents(position.creditLimit - creditExposure(position));
}

/** Percentage of the limit in use (100 when the limit is 0 and anything is owed). */
export function creditUsedPercent(position: CreditPosition): number {
  const exposure = creditExposure(position);
  if (position.creditLimit <= 0) return exposure > 0 ? 100 : 0;
  return Math.round((exposure / position.creditLimit) * 1000) / 10;
}

export interface CreditCheckInput extends CreditPosition {
  newAmount: number;
  onHold?: boolean;
  /** An approved credit override (S-18.17) for this order / dispatch. */
  overrideApproved?: boolean;
}

export function checkCreditLimit(input: CreditCheckInput): RuleResult {
  if (input.onHold) return fail('BR-08', 'CUSTOMER_ON_HOLD', 'rules.br08.onHold');
  const exposure = creditExposure(input, input.newAmount);
  if (exposure > cents(input.creditLimit) && !input.overrideApproved) {
    return fail('BR-08', 'CREDIT_LIMIT_EXCEEDED', 'rules.br08.limitExceeded', {
      limit: cents(input.creditLimit),
      exposure,
      over: cents(exposure - input.creditLimit),
    });
  }
  return pass();
}
