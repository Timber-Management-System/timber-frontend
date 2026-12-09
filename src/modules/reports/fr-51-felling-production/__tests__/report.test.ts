import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkRun,
  fellingGroups,
  inRange,
  yieldGroups,
  yieldTone,
  type FellingRecord,
  type ProductionRun,
} from '../utils/report.ts';

const run = (over: Partial<ProductionRun> = {}): ProductionRun => ({
  orderId: 'PO-1',
  date: '2026-12-01',
  machine: 'Band Saw 1',
  species: 'Teak',
  logs: 4,
  inputM3: 2,
  inputBasis: 'UNDER_BARK',
  outputM3: 1.1,
  outputBasis: 'UNDER_BARK',
  method: 'SMALIAN',
  wastage: { SAWDUST: 0.3, SLABS: 0.4, TRIMMINGS: 0.1, DEFECTS: 0.1 },
  byProductM3: 0.4,
  ...over,
});

test('BR-14: yield and wastage add up to 100 %', () => {
  const c = checkRun(run());
  assert.equal(c.check.ok, true);
  assert.equal(c.yieldPct, 55);
  assert.equal(c.yieldPct + c.wastagePct, 100);
});

test('BR-15 mixed bark basis and BR-14 output over input fail the run', () => {
  const mixed = checkRun(run({ inputBasis: 'OVER_BARK' }));
  assert.equal(!mixed.check.ok && mixed.check.code, 'BASIS_MISMATCH');
  const over = checkRun(run({ outputM3: 2.5 }));
  assert.equal(!over.check.ok && over.check.code, 'OUTPUT_EXCEEDS_INPUT');
});

test('yield groups total input and output, weakest first', () => {
  const groups = yieldGroups(
    [run(), run({ species: 'Jak', inputM3: 2, outputM3: 0.8 }), run({ orderId: 'PO-2' })],
    'species',
  );
  assert.deepEqual(
    groups.map((g) => [g.key, g.runs, g.yieldPct]),
    [
      ['Jak', 1, 40],
      ['Teak', 2, 55],
    ],
  );
  assert.equal(groups[1].wastage.SLABS, 0.8);
});

test('felling groups by site with m³ per tree', () => {
  const rec = (site: string, trees: number, m3: number): FellingRecord => ({
    date: '2026-12-01',
    site,
    permitRef: 'FP-1',
    species: 'Teak',
    trees,
    logs: trees * 3,
    volumeM3: m3,
    basis: 'OVER_BARK',
    method: 'SMALIAN',
  });
  const g = fellingGroups([rec('A', 2, 3), rec('A', 2, 5), rec('B', 1, 1)], 'site');
  assert.deepEqual(
    g.map((x) => [x.key, x.trees, x.volumeM3, x.m3PerTree]),
    [
      ['A', 4, 8, 2],
      ['B', 1, 1, 1],
    ],
  );
});

test('tone and date range', () => {
  assert.equal(yieldTone(56, 50, 40), 'ok');
  assert.equal(yieldTone(45, 50, 40), 'warn');
  assert.equal(yieldTone(30, 50, 40), 'crit');
  assert.equal(inRange([run({ date: '2026-09-01' }), run()], '2026-10-01', '2026-12-08').length, 1);
});
