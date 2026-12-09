import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { addDays, companyToday, diffDays, toCompanyDate } from '../../../../shared/lib/dates.ts';
import type { ExpiringDocument } from '../types/expiry.types.ts';
import { daysRemaining, severityFor, summarizeExpiry, thresholdFor } from '../utils/expiry.ts';

const TODAY = '2026-11-18';
const doc = (
  id: string,
  kind: ExpiringDocument['kind'],
  inDays: number,
  status: ExpiringDocument['status'] = 'ACTIVE',
): ExpiringDocument => ({
  id,
  reference: id,
  kind,
  holder: 'H',
  issuedOn: '2026-01-01',
  expiresOn: addDays(TODAY, inDays),
  status,
});

describe('FR-07 thresholds', () => {
  test('documents within 30, 14 and 7 days land in the right band', () => {
    assert.equal(thresholdFor(31), null);
    assert.equal(thresholdFor(30), 30);
    assert.equal(thresholdFor(15), 30);
    assert.equal(thresholdFor(14), 14);
    assert.equal(thresholdFor(8), 14);
    assert.equal(thresholdFor(7), 7);
    assert.equal(thresholdFor(1), 7);
  });
  test('a document is still valid on its expiry day and expired the day after', () => {
    assert.equal(thresholdFor(0), 7);
    assert.equal(thresholdFor(-1), 'EXPIRED');
    assert.equal(thresholdFor(-400), 'EXPIRED');
  });
  test('severity follows the threshold', () => {
    assert.deepEqual(
      [30, 14, 7, 'EXPIRED'].map((t) => severityFor(t as 30)),
      ['notice', 'urgent', 'critical', 'expired'],
    );
  });
});

describe('FR-07 date maths (Colombo calendar days)', () => {
  test('days remaining counts calendar days', () => {
    assert.equal(daysRemaining('2026-11-25', TODAY), 7);
    assert.equal(daysRemaining(TODAY, TODAY), 0);
    assert.equal(daysRemaining('2026-11-17', TODAY), -1);
    assert.equal(diffDays('2026-02-27', '2026-03-01'), 2);
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  });
  test('the company date is Colombo time, not UTC or the browser zone', () => {
    // 20:00 UTC on the 17th is 01:30 on the 18th in Colombo (UTC+5:30).
    assert.equal(toCompanyDate(new Date('2026-11-17T20:00:00Z'), 'Asia/Colombo'), '2026-11-18');
    assert.equal(toCompanyDate(new Date('2026-11-17T20:00:00Z'), 'UTC'), '2026-11-17');
    assert.equal(companyToday(new Date('2026-11-17T18:29:00Z'), 'Asia/Colombo'), '2026-11-17');
    assert.equal(companyToday(new Date('2026-11-17T18:31:00Z'), 'Asia/Colombo'), '2026-11-18');
  });
});

describe('FR-07 dashboard summary', () => {
  test('counts licences, permits, urgent and expired; ignores inactive documents', () => {
    const s = summarizeExpiry(
      [
        doc('a', 'COMPANY_LICENCE', 12),
        doc('b', 'FELLING_PERMIT', 3),
        doc('c', 'TRANSPORT_PERMIT', 7),
        doc('d', 'FELLING_PERMIT', 28),
        doc('e', 'TRANSPORT_PERMIT', -2),
        doc('f', 'FELLING_PERMIT', 200),
        doc('g', 'FELLING_PERMIT', 5, 'INACTIVE'),
      ],
      TODAY,
    );
    assert.deepEqual(s, {
      expiringLicences: 1,
      expiringPermits: 3,
      needsUrgentAttention: 3,
      expired: 1,
      critical: 2,
      urgent: 1,
      upcoming: 1,
      monitored: 6,
    });
  });
  test('empty state is all zeros', () => {
    const s = summarizeExpiry([], TODAY);
    assert.equal(
      Object.values(s).every((n) => n === 0),
      true,
    );
  });
});
