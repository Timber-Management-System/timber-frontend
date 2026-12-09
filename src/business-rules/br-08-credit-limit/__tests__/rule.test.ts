import assert from 'node:assert/strict';
import { test } from 'node:test';

import { availableCredit, checkCreditLimit, creditExposure, creditUsedPercent } from '../index.ts';

const pos = { creditLimit: 1_000_000, outstanding: 600_000, uninvoiced: 150_000 };

test('exposure, available credit and % used', () => {
  assert.equal(creditExposure(pos, 100_000), 850_000);
  assert.equal(availableCredit(pos), 250_000);
  assert.equal(creditUsedPercent(pos), 75);
  assert.equal(creditUsedPercent({ creditLimit: 0, outstanding: 1 }), 100);
});

test('blocks an order that goes over the limit unless an override is approved', () => {
  const over = checkCreditLimit({ ...pos, newAmount: 300_000 });
  assert.equal(over.ok, false);
  if (!over.ok) assert.equal(over.params?.over, 50_000);
  assert.equal(checkCreditLimit({ ...pos, newAmount: 300_000, overrideApproved: true }).ok, true);
  assert.equal(checkCreditLimit({ ...pos, newAmount: 250_000 }).ok, true, 'exactly at the limit is allowed');
});

test('cash-only (limit 0) and on-hold customers', () => {
  assert.equal(checkCreditLimit({ creditLimit: 0, outstanding: 0, newAmount: 1 }).ok, false);
  const hold = checkCreditLimit({ ...pos, newAmount: 1, onHold: true, overrideApproved: true });
  assert.equal(!hold.ok && hold.code, 'CUSTOMER_ON_HOLD');
});
