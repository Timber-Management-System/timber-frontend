import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { FellingEntryInput, QuotaPermit } from '../types/quota.types.ts';
import { recordFellingEntry, type QuotaServerState } from '../utils/quota-server.ts';

const NOW = new Date('2026-11-18T09:00:00Z');
const ctx = { officer: 'Officer A', now: NOW, today: '2026-11-18' };

const permit = (over: Partial<QuotaPermit> = {}): QuotaPermit => ({
  id: 'p1',
  reference: 'FP-1',
  siteName: 'Site',
  species: ['Teak'],
  allocatedM3: 100,
  usedM3: 60,
  status: 'ACTIVE',
  validFrom: '2026-01-01',
  validUntil: '2026-12-31',
  version: 1,
  ...over,
});
const state = (p = permit()): QuotaServerState => ({ permits: [p], entries: [], processed: {} });
const input = (over: Partial<FellingEntryInput> = {}): FellingEntryInput => ({
  permitId: 'p1',
  fellingDate: '2026-11-18',
  species: 'Teak',
  logCount: 5,
  volumeM3: 10,
  expectedPermitVersion: 1,
  idempotencyKey: 'key-1',
  ...over,
});

describe('FR-06 server rules (executable spec for the backend)', () => {
  test('accepts a valid entry, updates used quota and records remaining after', () => {
    const out = recordFellingEntry(state(), input(), ctx);
    assert.ok(out.ok);
    if (out.ok) {
      assert.equal(out.result.permit.usedM3, 70);
      assert.equal(out.result.entry.remainingAfterM3, 30);
      assert.equal(out.result.entry.status, 'APPROVED');
      assert.equal(out.result.entry.recordedBy, 'Officer A');
      assert.equal(out.state.permits[0].version, 2);
    }
  });

  test('an entry above the remaining quota is rejected, quota is unchanged, a BLOCKED entry is logged', () => {
    const out = recordFellingEntry(state(), input({ volumeM3: 45 }), ctx);
    assert.equal(out.ok, false);
    if (!out.ok) {
      assert.equal(out.error.code, 'QUOTA_EXCEEDED');
      assert.equal(out.error.availableM3, 40);
      assert.equal(out.state.permits[0].usedM3, 60);
      assert.equal(out.state.permits[0].version, 1);
      assert.equal(out.state.entries[0].status, 'BLOCKED');
    }
  });

  test('zero remaining quota rejects everything', () => {
    const out = recordFellingEntry(state(permit({ usedM3: 100 })), input({ volumeM3: 0.5 }), ctx);
    assert.equal(!out.ok && out.error.code, 'QUOTA_EXHAUSTED');
  });

  test('a duplicate submission (same idempotency key) is saved once and returns the same result', () => {
    const first = recordFellingEntry(state(), input(), ctx);
    assert.ok(first.ok);
    if (!first.ok) return;
    const second = recordFellingEntry(first.state, input(), ctx);
    assert.ok(second.ok);
    if (second.ok) {
      assert.equal(second.state.entries.length, 1);
      assert.equal(second.state.permits[0].usedM3, 70);
      assert.equal(second.result.entry.id, first.result.entry.id);
    }
  });

  test('concurrent submissions: the second one, built on stale data, is refused and nothing is double-spent', () => {
    const s0 = state(permit({ usedM3: 50 })); // 50 left
    const a = recordFellingEntry(s0, input({ volumeM3: 40, idempotencyKey: 'a' }), ctx);
    assert.ok(a.ok);
    if (!a.ok) return;
    // Second user still looks at version 1 and asks for 40 more.
    const b = recordFellingEntry(a.state, input({ volumeM3: 40, idempotencyKey: 'b' }), ctx);
    assert.equal(!b.ok && b.error.code, 'QUOTA_CHANGED');
    // Even with the refreshed version, only 10 m3 are left, so 40 is blocked.
    const c = recordFellingEntry(a.state, input({ volumeM3: 40, idempotencyKey: 'c', expectedPermitVersion: 2 }), ctx);
    assert.equal(!c.ok && c.error.code, 'QUOTA_EXCEEDED');
    assert.equal(a.state.permits[0].usedM3, 90);
  });

  test('quota stays consistent: used = sum of approved entries, remaining = allocated - used', () => {
    let s = state(permit({ usedM3: 0 }));
    for (const [i, v] of [10, 25.5, 30, 50, 20].entries()) {
      const p = s.permits[0];
      const out = recordFellingEntry(
        s,
        input({ volumeM3: v, idempotencyKey: `k${i}`, expectedPermitVersion: p.version }),
        ctx,
      );
      s = out.state;
    }
    const approved = s.entries.filter((e) => e.status === 'APPROVED');
    const sum = approved.reduce((n, e) => n + e.volumeM3, 0);
    assert.equal(Math.round(sum * 1000) / 1000, s.permits[0].usedM3);
    assert.equal(s.permits[0].usedM3, 85.5); // 10 + 25.5 + 30 + 20; the 50 was blocked
    assert.equal(s.entries.filter((e) => e.status === 'BLOCKED').length, 1);
    assert.ok(s.permits[0].usedM3 <= s.permits[0].allocatedM3);
  });

  test('inactive or expired permits and dates outside validity are refused', () => {
    assert.equal(!recordFellingEntry(state(permit({ status: 'EXPIRED' })), input(), ctx).ok, true);
    const late = recordFellingEntry(
      state(permit({ validUntil: '2026-11-01' })),
      input({ fellingDate: '2026-11-05' }),
      ctx,
    );
    assert.equal(!late.ok && late.error.code, 'DOCUMENT_EXPIRED');
  });
});
