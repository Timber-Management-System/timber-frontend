import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkAdjustmentReason, checkDeleteNotAllowed, diffForAdjustment } from '../index.ts';

test('delete is never allowed', () => {
  const r = checkDeleteNotAllowed('FP-2026-001');
  assert.equal(!r.ok && r.code, 'DELETE_NOT_ALLOWED');
});

test('an adjustment needs a real reason', () => {
  assert.equal(checkAdjustmentReason('typo').ok, false);
  assert.equal(checkAdjustmentReason('Survey corrected by forest officer').ok, true);
});

test('lists only the changed fields', () => {
  const diff = diffForAdjustment({ quota: 100, site: 'A' }, { quota: 120, site: 'A' });
  assert.deepEqual(diff, [{ field: 'quota', from: 100, to: 120 }]);
});
