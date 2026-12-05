import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  checkPermitQuota,
  remainingQuota,
  utilizationPercent,
} from '../../../../business-rules/br-01-permit-quota/index.ts';
import {
  canSubmitFelling,
  previewQuota,
  validateFellingForm,
  type FellingFormValues,
} from '../schemas/felling-entry.schema.ts';
import type { QuotaPermit } from '../types/quota.types.ts';

const permit = (over: Partial<QuotaPermit> = {}): QuotaPermit => ({
  id: 'p1',
  reference: 'FP-1',
  siteName: 'Site',
  species: ['Teak'],
  allocatedM3: 12500,
  usedM3: 8379.5,
  status: 'ACTIVE',
  validFrom: '2026-01-01',
  validUntil: '2026-12-31',
  version: 1,
  ...over,
});
const form = (over: Partial<FellingFormValues> = {}): FellingFormValues => ({
  permitId: 'p1',
  species: 'Teak',
  fellingDate: '2026-11-18',
  logCount: '24',
  volumeM3: '185',
  ...over,
});
const TODAY = '2026-11-18';

describe('FR-06 quota maths', () => {
  test('remaining = allocated - used', () => {
    assert.equal(remainingQuota(12500, 8379.5), 4120.5);
    assert.equal(remainingQuota(0.3, 0.1), 0.2); // no floating-point noise
  });
  test('utilization percent, to one decimal', () => {
    assert.equal(utilizationPercent(12500, 8379.5), 67);
    assert.equal(utilizationPercent(15000, 0), 0);
    assert.equal(utilizationPercent(40, 40), 100);
  });
  test('zero allocation never divides by zero', () => {
    assert.equal(utilizationPercent(0, 0), 0);
    assert.equal(utilizationPercent(0, 5), 100);
    assert.equal(utilizationPercent(Number.NaN, 5), 0);
  });
});

describe('FR-06 BR-01 quota check', () => {
  const base = { allocatedM3: 100, usedM3: 60 };
  test('accepts a quantity within the remaining quota, including exactly the remaining quota', () => {
    assert.deepEqual(checkPermitQuota({ ...base, requestedM3: 10 }), { ok: true });
    assert.deepEqual(checkPermitQuota({ ...base, requestedM3: 40 }), { ok: true });
  });
  test('rejects a quantity above the remaining quota with the figures needed for the message', () => {
    const r = checkPermitQuota({ ...base, requestedM3: 40.001 });
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.code, 'QUOTA_EXCEEDED');
      assert.equal(r.params?.available, 40);
      assert.equal(r.params?.deficit, 0.001);
    }
  });
  test('zero remaining quota blocks every entry', () => {
    const r = checkPermitQuota({ allocatedM3: 40, usedM3: 40, requestedM3: 0.001 });
    assert.equal(r.ok === false && r.code, 'QUOTA_EXHAUSTED');
  });
  test('invalid quantities are rejected', () => {
    for (const requestedM3 of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = checkPermitQuota({ ...base, requestedM3 });
      assert.equal(r.ok === false && r.code, 'INVALID_QUANTITY');
    }
  });
});

describe('FR-06 live preview (the two reference states)', () => {
  test('STATE 1: permitted entry shows available, requested and remaining after', () => {
    const p = previewQuota(permit(), '185');
    assert.deepEqual(p, { state: 'allowed', availableM3: 4120.5, requestedM3: 185, afterM3: 3935.5 });
  });
  test('STATE 2: exceedance shows available, requested and deficit', () => {
    const p = previewQuota(permit(), '4500');
    assert.deepEqual(p, {
      state: 'blocked',
      availableM3: 4120.5,
      requestedM3: 4500,
      deficitM3: 379.5,
      exhausted: false,
    });
  });
  test('exhausted permit is flagged', () => {
    const p = previewQuota(permit({ usedM3: 12500 }), '1');
    assert.equal(p.state === 'blocked' && p.exhausted, true);
  });
  test('empty and malformed input is idle / invalid, never allowed', () => {
    assert.equal(previewQuota(permit(), '').state, 'idle');
    assert.equal(previewQuota(undefined, '5').state, 'idle');
    for (const bad of ['abc', '-5', '0', '1.2345', '1e3', '5,5', ' ']) {
      assert.notEqual(previewQuota(permit(), bad).state, 'allowed', bad);
    }
  });
});

describe('FR-06 form validation', () => {
  test('a valid form has no errors and can be submitted', () => {
    assert.deepEqual(validateFellingForm(form(), permit(), TODAY), {});
    assert.equal(canSubmitFelling(form(), permit(), TODAY), true);
  });
  test('invalid quantities give field errors', () => {
    for (const volumeM3 of ['', 'abc', '0', '-3', '1.2345']) {
      assert.ok(validateFellingForm(form({ volumeM3 }), permit(), TODAY).volumeM3, `volume "${volumeM3}"`);
    }
    for (const logCount of ['', '0', '1.5', '-2', 'x']) {
      assert.ok(validateFellingForm(form({ logCount }), permit(), TODAY).logCount, `logs "${logCount}"`);
    }
  });
  test('submission is blocked when the quota is exceeded even though every field is valid', () => {
    const v = form({ volumeM3: '4500' });
    assert.deepEqual(validateFellingForm(v, permit(), TODAY), {});
    assert.equal(canSubmitFelling(v, permit(), TODAY), false);
  });
  test('future date, date outside the permit, inactive permit and wrong species are rejected', () => {
    assert.ok(validateFellingForm(form({ fellingDate: '2026-11-19' }), permit(), TODAY).fellingDate);
    assert.ok(validateFellingForm(form({ fellingDate: '2025-12-31' }), permit(), TODAY).fellingDate);
    assert.ok(
      validateFellingForm(form({ fellingDate: '2026-11-10' }), permit({ validUntil: '2026-11-01' }), TODAY).fellingDate,
    );
    assert.ok(validateFellingForm(form(), permit({ status: 'EXPIRED' }), TODAY).permitId);
    assert.ok(validateFellingForm(form({ species: 'Pine' }), permit(), TODAY).species);
  });
});
