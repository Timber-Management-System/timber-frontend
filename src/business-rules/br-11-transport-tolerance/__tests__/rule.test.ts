import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkTransportTolerance, transportDifference } from '../index.ts';

test('difference in m³ and %', () => {
  assert.deepEqual(transportDifference(10, 9.5), { differenceM3: -0.5, percent: 5 });
});

test('flags a difference over the tolerance', () => {
  assert.equal(checkTransportTolerance({ loadedM3: 10, receivedM3: 9.8, tolerancePercent: 2 }).ok, true);
  const r = checkTransportTolerance({ loadedM3: 10, receivedM3: 9.7, tolerancePercent: 2 });
  assert.equal(!r.ok && r.code, 'BEYOND_TOLERANCE');
});
