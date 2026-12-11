import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeChanges,
  stemVolume,
  suggestedLogs,
  toInput,
  validateFelledTree,
} from '../schemas/felled-trees.schema.ts';

const ok = {
  fellingDate: '2026-12-08',
  workOrderId: '',
  siteLotId: '4',
  treeRecordId: '2',
  teamId: 'TEAM-A',
  coordinator: 'Asela Silva',
  actualLength: '12.5',
  actualDiameter: '45',
  logCount: '4',
  remarks: '',
  reason: '',
};

describe('FR-16 felled tree form', () => {
  it('works out the stem volume with Huber’s formula', () => {
    assert.equal(stemVolume(12.5, 45), 1.988);
    assert.equal(stemVolume(0, 45), 0);
    assert.equal(suggestedLogs(12.5), 4);
    assert.equal(suggestedLogs(3), 1);
  });
  it('accepts a complete record', () => {
    assert.deepEqual(validateFelledTree(ok, '2026-12-09', false), {});
    assert.equal(toInput(ok).actualLength, 12.5);
  });
  it('refuses a felling dated in the future', () => {
    assert.equal(validateFelledTree(ok, '2026-12-07', false).fellingDate, 'felledTrees.error.future');
  });
  it('needs a tree, a team and a coordinator', () => {
    const e = validateFelledTree({ ...ok, treeRecordId: '', teamId: '', coordinator: '' }, '2026-12-09', false);
    assert.equal(e.treeRecordId, 'validation.required');
    assert.equal(e.teamId, 'validation.required');
    assert.equal(e.coordinator, 'validation.required');
  });
  it('checks sizes and the log count', () => {
    const e = validateFelledTree(
      { ...ok, actualLength: '-1', actualDiameter: '900', logCount: '1.5' },
      '2026-12-09',
      false,
    );
    assert.equal(e.actualLength, 'felledTrees.error.length');
    assert.equal(e.actualDiameter, 'felledTrees.error.diameter');
    assert.equal(e.logCount, 'felledTrees.error.logs');
  });
  it('wants a reason for a correction (BR-09)', () => {
    assert.equal(validateFelledTree({ ...ok, reason: 'typo' }, '2026-12-09', true).reason, 'felledTrees.error.reason');
    assert.equal(validateFelledTree({ ...ok, reason: 'Tape measure misread' }, '2026-12-09', true).reason, undefined);
  });
  it('lists what a correction changed', () => {
    const before = { ...toInput(ok) };
    assert.deepEqual(describeChanges(before, { ...toInput(ok), actualLength: 12.8 }), [
      { key: 'felledTrees.field.length', from: '12.5', to: '12.8' },
    ]);
  });
});
