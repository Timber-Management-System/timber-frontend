import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { outputResults, validateOutput } from '../schemas/validateOutput.ts';
import type { ProductionOutput } from '../types/index.ts';

const base: ProductionOutput = {
  orderId: 'PO-2026-0042',
  inputLog: {
    logIds: ['LOG-008', 'LOG-009'],
    species: 'Teak',
    inputVolumeM3: 0.554,
    method: 'smalian',
    barkBasis: 'under-bark',
  },
  machineId: 'M-01',
  lines: [{ id: 'a', species: 'Teak', grade: 'A', size: '25×150×2400', pieces: 20, volumeM3: 0.3 }],
  wastage: {
    sawdust: { volumeM3: 0.1, isByProduct: false },
    slabsEdgings: { volumeM3: 0.154, isByProduct: true },
    trimmings: { volumeM3: 0, isByProduct: false },
    defects: { volumeM3: 0, isByProduct: false },
  },
  status: 'draft',
  history: [],
};

describe('FR-26 output checks (BR-14)', () => {
  it('passes when output + wastage = input, and yield + wastage = 100 %', () => {
    assert.deepEqual(validateOutput(base), { badLineIds: [] });
    const r = outputResults(base);
    assert.equal(r.yieldPercent, 54.2);
    assert.equal(r.yieldPercent + r.wastagePercent, 100);
  });

  it('blocks output above input', () => {
    const big = { ...base, lines: [{ ...base.lines[0], volumeM3: 0.6 }] };
    assert.equal(validateOutput(big).banner?.key, 'productionOutput.error.outputExceeds');
  });

  it('flags wastage that does not balance and incomplete lines', () => {
    const off = { ...base, wastage: { ...base.wastage, sawdust: { volumeM3: 0, isByProduct: false } } };
    assert.equal(validateOutput(off).summary?.key, 'productionOutput.error.notBalanced');
    const bad = { ...base, lines: [{ ...base.lines[0], size: ' ' }] };
    assert.deepEqual(validateOutput(bad).badLineIds, ['a']);
  });
});
