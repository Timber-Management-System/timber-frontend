import assert from 'node:assert/strict';
import { test } from 'node:test';

import { availableStock, checkAdjustment, checkNoNegativeStock } from '../index.ts';

test('available = on hand - reserved, never below zero', () => {
  assert.equal(availableStock(10, 3.5), 6.5);
  assert.equal(availableStock(2, 5), 0);
});

test('refuses to take more than is available', () => {
  const r = checkNoNegativeStock({ available: 10, requested: 12 });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(r.params, { available: 10, requested: 12, shortBy: 2 });
  assert.equal(checkNoNegativeStock({ available: 0.3, requested: 0.1 + 0.2 }).ok, true, 'no float noise');
  assert.equal(checkNoNegativeStock({ available: 5, requested: 0 }).ok, false);
});

test('adjustments may not leave a negative balance', () => {
  assert.equal(checkAdjustment({ onHand: 4, change: -5 }).ok, false);
  assert.equal(checkAdjustment({ onHand: 4, change: -4 }).ok, true);
  assert.equal(checkAdjustment({ onHand: 4, change: 2 }).ok, true);
});
