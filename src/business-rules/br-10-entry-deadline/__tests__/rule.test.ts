import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkEntryDeadline, daysLate } from '../index.ts';

test('counts calendar days', () => {
  assert.equal(daysLate('2026-12-01', '2026-12-04'), 3);
});

test('allows entries within the deadline and refuses late or future ones', () => {
  assert.equal(checkEntryDeadline({ eventDate: '2026-12-01', entryDate: '2026-12-04', maxDays: 3 }).ok, true);
  const late = checkEntryDeadline({ eventDate: '2026-12-01', entryDate: '2026-12-05', maxDays: 3 });
  assert.equal(!late.ok && late.code, 'ENTRY_TOO_LATE');
  const future = checkEntryDeadline({ eventDate: '2026-12-09', entryDate: '2026-12-08' });
  assert.equal(!future.ok && future.code, 'FUTURE_DATE');
});
