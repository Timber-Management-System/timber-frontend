import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { addDays } from '../../../../shared/lib/dates.ts';
import type { ExpiringDocument } from '../types/expiry.types.ts';
import { acknowledgeAlert, generateAlerts, type ExpiryServerState } from '../utils/alert-server.ts';

const TODAY = '2026-11-18';
const NOW = new Date('2026-11-18T03:00:00Z');
const doc = (id: string, inDays: number, over: Partial<ExpiringDocument> = {}): ExpiringDocument => ({
  id,
  reference: `REF-${id}`,
  kind: 'FELLING_PERMIT',
  holder: 'H',
  issuedOn: '2026-01-01',
  expiresOn: addDays(TODAY, inDays),
  status: 'ACTIVE',
  ...over,
});
const stateOf = (...documents: ExpiringDocument[]): ExpiryServerState => ({ documents, alerts: [] });

describe('FR-07 automated alert generation (executable spec for the daily backend job)', () => {
  test('generates the 30, 14, 7 day and expired alerts, and nothing for far-away documents', () => {
    const s = generateAlerts(stateOf(doc('a', 30), doc('b', 14), doc('c', 7), doc('d', -1), doc('e', 31)), NOW, TODAY);
    const byDoc = Object.fromEntries(s.alerts.map((a) => [a.documentId, a.threshold]));
    assert.deepEqual(byDoc, { a: 30, b: 14, c: 7, d: 'EXPIRED' });
    assert.equal(s.alerts.find((a) => a.documentId === 'c')?.severity, 'critical');
    assert.equal(s.alerts.find((a) => a.documentId === 'd')?.severity, 'expired');
  });

  test('running the job again (even many times a day) never creates duplicates', () => {
    const once = generateAlerts(stateOf(doc('a', 10), doc('b', 3)), NOW, TODAY);
    const twice = generateAlerts(once, new Date('2026-11-18T15:00:00Z'), TODAY);
    const thrice = generateAlerts(twice, NOW, TODAY);
    assert.equal(thrice.alerts.length, 2);
    assert.equal(twice, once); // nothing changed, same object
  });

  test('a document progresses through its thresholds on later days, one new alert each', () => {
    let s = stateOf(doc('a', 30));
    for (const day of [0, 1, 15, 16, 22, 23, 31]) {
      const today = addDays(TODAY, day);
      s = generateAlerts(s, NOW, today);
    }
    assert.deepEqual(s.alerts.map((a) => a.threshold).reverse(), [30, 14, 7, 'EXPIRED']);
  });

  test('a missed job does not back-fill older thresholds', () => {
    const s = generateAlerts(stateOf(doc('a', 6)), NOW, TODAY);
    assert.deepEqual(
      s.alerts.map((a) => a.threshold),
      [7],
    );
  });

  test('inactive (renewed / cancelled) documents are never alerted on', () => {
    const s = generateAlerts(stateOf(doc('a', 3, { status: 'INACTIVE' })), NOW, TODAY);
    assert.equal(s.alerts.length, 0);
  });

  test('renewal (new expiry date) starts a fresh cycle and keeps the old alerts as history', () => {
    const before = generateAlerts(stateOf(doc('a', 5)), NOW, TODAY);
    const renewed: ExpiryServerState = { ...before, documents: [doc('a', 20)] };
    const after = generateAlerts(renewed, NOW, TODAY);
    assert.equal(after.alerts.length, 2);
    assert.deepEqual(after.alerts.map((a) => a.threshold).sort(), [7, 30].sort());
  });

  test('no documents: empty state stays empty', () => {
    assert.deepEqual(generateAlerts(stateOf(), NOW, TODAY).alerts, []);
  });
});

describe('FR-07 acknowledgement and history', () => {
  const base = generateAlerts(stateOf(doc('a', 5), doc('b', 12)), NOW, TODAY);
  const id = base.alerts[0].id;

  test('acknowledging stores who and when, and the stored alert (not the screen) is the truth', () => {
    const out = acknowledgeAlert(base, id, 'Nimali', new Date('2026-11-18T05:00:00Z'));
    assert.ok(out.ok);
    if (out.ok) {
      assert.equal(out.alert.acknowledgedBy, 'Nimali');
      assert.equal(out.state.alerts.find((a) => a.id === id)?.acknowledgedAt, '2026-11-18T05:00:00.000Z');
      assert.equal(out.state.alerts.filter((a) => !a.acknowledgedAt).length, 1);
    }
  });

  test('acknowledgement survives later job runs and the alert stays in history', () => {
    const acked = acknowledgeAlert(base, id, 'Nimali', NOW);
    assert.ok(acked.ok);
    if (!acked.ok) return;
    const later = generateAlerts(acked.state, new Date('2026-11-19T03:00:00Z'), addDays(TODAY, 1));
    assert.equal(later.alerts.length, 2);
    assert.ok(later.alerts.find((a) => a.id === id)?.acknowledgedAt);
  });

  test('acknowledging twice keeps the first person and time; unknown id is NOT_FOUND', () => {
    const first = acknowledgeAlert(base, id, 'Nimali', NOW);
    assert.ok(first.ok);
    if (!first.ok) return;
    const second = acknowledgeAlert(first.state, id, 'Someone else', new Date('2026-11-20T00:00:00Z'));
    assert.ok(second.ok);
    if (second.ok) assert.equal(second.alert.acknowledgedBy, 'Nimali');
    const missing = acknowledgeAlert(base, 'nope', 'x', NOW);
    assert.equal(!missing.ok && missing.code, 'NOT_FOUND');
  });
});
