import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkPermitQuota } from '../index.ts';

test('BR-01 blocks felling over the remaining quota', () => {
  assert.equal(checkPermitQuota({ allocatedM3: 100, usedM3: 80, requestedM3: 20 }).ok, true);
  const r = checkPermitQuota({ allocatedM3: 100, usedM3: 80, requestedM3: 21 });
  assert.equal(!r.ok && r.code, 'QUOTA_EXCEEDED');
});
