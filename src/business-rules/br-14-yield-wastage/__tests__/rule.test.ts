import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkYieldWastage, wastagePercent, yieldAndWastage, yieldPercent } from '../index.ts';

test('yield and wastage always add up to 100 %', () => {
  for (const [input, output] of [
    [3, 1],
    [10, 6.25],
    [7.7, 4.4],
  ]) {
    assert.equal(Math.round((yieldPercent(input, output) + wastagePercent(input, output)) * 10) / 10, 100);
  }
  assert.deepEqual(yieldAndWastage(10, 6), { yieldPercent: 60, wastagePercent: 40, wastageM3: 4 });
  assert.equal(yieldPercent(0, 1), 0);
});

test('output can never exceed input', () => {
  const r = checkYieldWastage({ inputM3: 5, outputM3: 5.1 });
  assert.equal(!r.ok && r.code, 'OUTPUT_EXCEEDS_INPUT');
  assert.equal(checkYieldWastage({ inputM3: 5, outputM3: 5 }).ok, true);
});
