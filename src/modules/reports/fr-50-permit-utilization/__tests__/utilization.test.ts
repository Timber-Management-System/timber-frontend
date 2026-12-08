import assert from 'node:assert/strict';
import { test } from 'node:test';

import { utilisationRow, utilisationRows, utilisationSummary, type PermitInput } from '../utils/utilization.ts';

const permit = (over: Partial<PermitInput> = {}): PermitInput => ({
  id: 'P1',
  reference: 'FP-1',
  siteName: 'Site',
  species: ['Teak'],
  allocatedM3: 100,
  usedM3: 50,
  status: 'ACTIVE',
  validFrom: '2026-01-01',
  validUntil: '2026-12-31',
  ...over,
});
const today = '2026-07-01'; // day 182 of the permit

test('a permit used at an even pace is on track', () => {
  const r = utilisationRow(permit({ usedM3: 45 }), [], today);
  assert.equal(r.usedPct, 45);
  assert.equal(r.remainingM3, 55);
  assert.equal(r.daysLeft, 183);
  assert.equal(r.outlook, 'ON_TRACK');
});

test('fast felling runs out before expiry, with the date', () => {
  const r = utilisationRow(permit({ usedM3: 80 }), [], today);
  assert.equal(r.outlook, 'RUNS_OUT_FIRST');
  assert.ok(r.runsOutOn && r.runsOutOn > today && r.runsOutOn < '2026-12-31');
});

test('slow felling leaves quota unused', () => {
  const r = utilisationRow(permit({ usedM3: 10 }), [], today);
  assert.equal(r.outlook, 'UNDERUSED');
  assert.ok(r.projectedUnusedM3 > 70);
});

test('used up, expired and suspended permits', () => {
  assert.equal(utilisationRow(permit({ usedM3: 100 }), [], today).outlook, 'USED_UP');
  const expired = utilisationRow(permit({ validUntil: '2026-06-30' }), [], today);
  assert.equal(expired.outlook, 'CLOSED');
  assert.equal(expired.projectedUnusedM3, 50);
  assert.equal(utilisationRow(permit({ status: 'SUSPENDED' }), [], today).outlook, 'CLOSED');
});

test('last felling, blocked attempts, ordering and summary', () => {
  const entries = [
    { permitId: 'P1', fellingDate: '2026-03-01', volumeM3: 5, status: 'APPROVED' as const },
    { permitId: 'P1', fellingDate: '2026-05-01', volumeM3: 5, status: 'APPROVED' as const },
    { permitId: 'P1', fellingDate: '2026-06-01', volumeM3: 99, status: 'BLOCKED' as const },
  ];
  const r = utilisationRow(permit(), entries, today);
  assert.equal(r.lastFelling, '2026-05-01');
  assert.equal(r.blockedAttempts, 1);
  const rows = utilisationRows(
    [permit({ id: 'ok' }), permit({ id: 'fast', usedM3: 80 }), permit({ id: 'old', validUntil: '2026-01-31' })],
    [],
    today,
  );
  assert.deepEqual(
    rows.map((x) => x.permit.id),
    ['fast', 'ok', 'old'],
  );
  const s = utilisationSummary(rows);
  assert.equal(s.activePermits, 2);
  assert.equal(s.nearFull, 1);
  assert.equal(s.lostM3, 50);
});
