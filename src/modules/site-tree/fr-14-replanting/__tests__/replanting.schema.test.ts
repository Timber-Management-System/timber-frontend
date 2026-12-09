import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { survivalRate, toFormValues, validateReplanting } from '../schemas/replanting.schema.ts';

const today = '2026-12-09';
const ok = {
  ...toFormValues(),
  plantingDate: '2026-12-20',
  siteLotId: '4',
  species: 'Teak',
  treeCount: '120',
  teamId: 'TEAM-A',
  supervisor: 'Asela Silva',
};

describe('FR-14 replanting schema', () => {
  it('accepts a planned job and needs the main fields', () => {
    assert.deepEqual(validateReplanting(ok, today, false), {});
    const errors = validateReplanting(toFormValues(), today, false);
    assert.deepEqual(Object.keys(errors).sort(), [
      'plantingDate',
      'siteLotId',
      'species',
      'supervisor',
      'teamId',
      'treeCount',
    ]);
  });

  it('keeps dates honest: no past planned job, no future finished job', () => {
    assert.equal(
      validateReplanting({ ...ok, plantingDate: '2026-12-01' }, today, false).plantingDate,
      'replanting.error.pastPlanned',
    );
    assert.equal(
      validateReplanting({ ...ok, status: 'COMPLETED' }, today, false).plantingDate,
      'replanting.error.futureDone',
    );
  });

  it('checks survival against the planted count', () => {
    const done = { ...ok, plantingDate: '2026-10-01', status: 'COMPLETED' as const, lastCheckDate: '2026-12-01' };
    assert.deepEqual(validateReplanting({ ...done, survivingCount: '100' }, today, false), {});
    assert.equal(
      validateReplanting({ ...done, survivingCount: '130' }, today, false).survivingCount,
      'replanting.error.surviving',
    );
    assert.equal(survivalRate({ treeCount: 120, survivingCount: 102 }), 85);
    assert.equal(survivalRate({ treeCount: 120, survivingCount: null }), null);
  });

  it('needs a reason when a record is changed', () => {
    assert.equal(validateReplanting(ok, today, true).reason, 'replanting.error.reason');
    assert.deepEqual(validateReplanting({ ...ok, reason: 'Moved after heavy rain' }, today, true), {});
  });
});
