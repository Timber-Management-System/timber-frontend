import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedFields, limitText, ruleOf, speciesGradeValue } from '../api/grade-rules-format.ts';

const b = { grade: 'B', maxKnotsPerM: 3, maxSplitMm: 0, rotInsect: 'NONE' as const, priceFactor: 0.85 };
const reject = { grade: 'R', rotInsect: 'ANY' as const };

test('a missing limit reads as any, zero as none, and the reject price as by-product', () => {
  assert.deepEqual(limitText(b, 'maxKnotsPerM'), { key: 'masterData.grades.limit.maxKnotsPerM', value: '3' });
  assert.deepEqual(limitText(b, 'maxSplitMm'), { key: 'masterData.grades.limit.none' });
  assert.deepEqual(limitText(b, 'maxWanePct'), { key: 'masterData.grades.limit.any' });
  assert.deepEqual(limitText(b, 'priceFactor'), { value: '0.85' });
  assert.deepEqual(limitText(reject, 'priceFactor'), { key: 'masterData.grades.limit.byProduct' });
});

test('the reject grade is matched by name in species and inspections', () => {
  assert.equal(speciesGradeValue({ code: 'R' }), 'Reject');
  assert.equal(speciesGradeValue({ code: 'A' }), 'A');
  assert.equal(ruleOf([b, reject], 'REJECTED'), reject);
  assert.equal(ruleOf([b, reject], 'B'), b);
});

test('only the changed cells of a proposal are marked', () => {
  assert.deepEqual(changedFields(b, { ...b, priceFactor: 0.8, maxWanePct: 10 }), ['maxWanePct', 'priceFactor']);
  assert.deepEqual(changedFields(b, b), []);
});
