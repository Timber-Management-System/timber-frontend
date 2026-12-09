import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toInput, validateWorkOrder } from '../schemas/work-orders.schema.ts';

const ok = {
  scheduledDate: '2026-12-10',
  siteLotId: '1',
  teamId: 'TEAM-A',
  coordinator: 'Asela Silva',
  equipment: ['Chainsaw'],
  targetTrees: '10',
  notes: '  ',
};

describe('FR-15 work order form', () => {
  it('accepts a complete order', () => {
    assert.deepEqual(validateWorkOrder(ok, '2026-12-09', true), {});
    assert.equal(toInput(ok).targetTrees, 10);
    assert.equal(toInput(ok).notes, '');
  });
  it('needs a team, a coordinator, a lot and equipment', () => {
    const errors = validateWorkOrder(
      { ...ok, teamId: '', coordinator: '', siteLotId: '', equipment: [] },
      '2026-12-09',
      true,
    );
    assert.equal(errors.teamId, 'validation.required');
    assert.equal(errors.coordinator, 'validation.required');
    assert.equal(errors.siteLotId, 'validation.required');
    assert.equal(errors.equipment, 'workOrders.error.equipment');
  });
  it('does not schedule a new order in the past, but an edit may keep its date', () => {
    assert.equal(validateWorkOrder(ok, '2026-12-11', true).scheduledDate, 'workOrders.error.pastDate');
    assert.equal(validateWorkOrder(ok, '2026-12-11', false).scheduledDate, undefined);
  });
  it('wants a whole number of trees between 1 and 500', () => {
    assert.equal(
      validateWorkOrder({ ...ok, targetTrees: '2.5' }, '2026-12-09', true).targetTrees,
      'workOrders.error.target',
    );
    assert.equal(
      validateWorkOrder({ ...ok, targetTrees: '0' }, '2026-12-09', true).targetTrees,
      'workOrders.error.target',
    );
    assert.equal(
      validateWorkOrder({ ...ok, targetTrees: '501' }, '2026-12-09', true).targetTrees,
      'workOrders.error.target',
    );
  });
});
