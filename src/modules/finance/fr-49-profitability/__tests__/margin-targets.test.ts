import assert from 'node:assert/strict';
import { test } from 'node:test';

import { targetErrors, toPct } from '../utils/margin-targets.ts';
import { marginTone, targetFor } from '../utils/profitability.ts';

const settings = { targetPct: 25, floorPct: 12, warnWithinPts: 3, speciesTargets: { Teak: 30 } };

test('a species with its own target is measured against it', () => {
  assert.equal(targetFor(settings, 'Teak'), 30);
  assert.equal(targetFor(settings, 'Jak'), 25);
  assert.equal(targetFor(settings), 25);
  assert.equal(marginTone(26, settings, 'Teak'), 'warn');
  assert.equal(marginTone(26, settings, 'Jak'), 'ok');
});

test('a row just under its target is not flagged, and the minimum still wins', () => {
  assert.equal(marginTone(22, settings), 'ok');
  assert.equal(marginTone(21.9, settings), 'warn');
  assert.equal(marginTone(11, { ...settings, warnWithinPts: 20 }), 'crit');
});

test('the targets form follows the backend rules', () => {
  const form = { target: '25', minimum: '12', warnWithin: '', species: { 1: '', 2: '30' } };
  assert.deepEqual(targetErrors(form), {});
  assert.deepEqual(targetErrors({ ...form, target: '', minimum: '101' }), { target: 'percent', minimum: 'percent' });
  assert.deepEqual(targetErrors({ ...form, minimum: '26' }), { minimum: 'aboveTarget' });
  assert.deepEqual(targetErrors({ ...form, warnWithin: '60', species: { 2: '5' } }), {
    warnWithin: 'points',
    'species-2': 'belowMinimum',
  });
  assert.equal(toPct(' '), undefined);
  assert.equal(toPct('2.5'), 2.5);
});
