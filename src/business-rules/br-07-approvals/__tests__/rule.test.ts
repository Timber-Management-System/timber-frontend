import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkApproved, checkCanApprove, needsApproval } from '../index.ts';

test('write-offs and price changes need approval', () => {
  assert.equal(needsApproval('WRITE_OFF'), true);
  assert.equal(needsApproval('PRICE_CHANGE'), true);
});

test('four-eyes: the requester cannot approve their own change', () => {
  const base = { action: 'WRITE_OFF' as const, requestedBy: 'USR-1', approverCanApprove: true };
  const self = checkCanApprove({ ...base, approverId: 'USR-1' });
  assert.equal(!self.ok && self.code, 'SELF_APPROVAL');
  assert.equal(checkCanApprove({ ...base, approverId: 'USR-2' }).ok, true);
  const noRight = checkCanApprove({ ...base, approverId: 'USR-2', approverCanApprove: false });
  assert.equal(!noRight.ok && noRight.code, 'NOT_AN_APPROVER');
});

test('a change only applies once approved', () => {
  assert.equal(checkApproved({ action: 'CREDIT_NOTE', status: 'PENDING' }).ok, false);
  assert.equal(checkApproved({ action: 'CREDIT_NOTE', status: 'APPROVED' }).ok, true);
});
