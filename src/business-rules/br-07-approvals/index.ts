import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-07: price changes, stock adjustments and write-offs need approval (FR-05, FR-31, FR-32, FR-37, FR-40, FR-41).
 *
 * Four-eyes rule: the person who asked for the change can't approve it. Approving needs the
 * "A" permission on the area (usePermission(area, 'A')); the backend checks both again.
 */
export const APPROVAL_ACTIONS = [
  'PRICE_CHANGE',
  'STOCK_ADJUSTMENT',
  'WRITE_OFF',
  'CREDIT_NOTE',
  'CREDIT_OVERRIDE',
  'QUOTA_AMENDMENT',
] as const;
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number];

/** Every action in this rule needs approval; listed so callers can ask instead of hard-coding. */
export function needsApproval(action: ApprovalAction): boolean {
  return APPROVAL_ACTIONS.includes(action);
}

export interface ApprovalCheckInput {
  action: ApprovalAction;
  /** User id of the person who asked for the change. */
  requestedBy: string;
  /** User id of the person approving now. */
  approverId: string;
  /** True if the approver's role has the "A" permission for the area. */
  approverCanApprove: boolean;
}

export function checkCanApprove({
  action,
  requestedBy,
  approverId,
  approverCanApprove,
}: ApprovalCheckInput): RuleResult {
  if (!approverCanApprove) return fail('BR-07', 'NOT_AN_APPROVER', 'rules.br07.notApprover', { action });
  if (requestedBy && requestedBy === approverId) {
    return fail('BR-07', 'SELF_APPROVAL', 'rules.br07.selfApproval', { action });
  }
  return pass();
}

/** A change that needs approval may only take effect once it is approved. */
export function checkApproved(input: { action: ApprovalAction; status: string }): RuleResult {
  if (input.status !== 'APPROVED') {
    return fail('BR-07', 'APPROVAL_REQUIRED', 'rules.br07.approvalRequired', { action: input.action });
  }
  return pass();
}
