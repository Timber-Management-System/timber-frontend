import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coverageRange, nextRun, parseRecipients, scheduleProblems, toCsv, weekday } from '../utils/schedule.ts';

const today = '2026-12-08'; // Tuesday

test('daily runs today if the time has not passed, else tomorrow', () => {
  assert.equal(weekday(today), 2);
  assert.deepEqual(nextRun({ frequency: 'DAILY', day: 0, time: '18:00' }, today, '10:00'), {
    date: today,
    time: '18:00',
  });
  assert.equal(nextRun({ frequency: 'DAILY', day: 0, time: '07:00' }, today, '10:00').date, '2026-12-09');
});

test('weekly and monthly next run', () => {
  assert.equal(nextRun({ frequency: 'WEEKLY', day: 1, time: '07:00' }, today, '10:00').date, '2026-12-14'); // next Monday
  assert.equal(nextRun({ frequency: 'WEEKLY', day: 2, time: '07:00' }, today, '10:00').date, '2026-12-15'); // passed today
  assert.equal(nextRun({ frequency: 'WEEKLY', day: 2, time: '12:00' }, today, '10:00').date, today);
  assert.equal(nextRun({ frequency: 'MONTHLY', day: 1, time: '06:00' }, today, '10:00').date, '2027-01-01');
  assert.equal(nextRun({ frequency: 'MONTHLY', day: 15, time: '06:00' }, today, '10:00').date, '2026-12-15');
});

test('recipients: split, dedupe, validate', () => {
  assert.deepEqual(parseRecipients('a@x.lk, A@x.lk; b@y.lk'), { valid: ['a@x.lk', 'b@y.lk'], invalid: [] });
  assert.deepEqual(parseRecipients('a@x.lk nope').invalid, ['nope']);
  const base = { name: 'Weekly', frequency: 'WEEKLY' as const, day: 1, time: '07:00', recipients: 'a@x.lk' };
  assert.deepEqual(scheduleProblems(base), []);
  assert.deepEqual(scheduleProblems({ ...base, recipients: '' }), ['RECIPIENT_REQUIRED']);
  assert.deepEqual(scheduleProblems({ ...base, name: ' ', time: '25:00', day: 9 }), [
    'NAME_REQUIRED',
    'INVALID_TIME',
    'INVALID_DAY',
  ]);
});

test('coverage of a run', () => {
  assert.deepEqual(coverageRange('PREVIOUS_DAY', today), { from: '2026-12-07', to: '2026-12-07' });
  assert.deepEqual(coverageRange('PREVIOUS_WEEK', today), { from: '2026-11-30', to: '2026-12-06' });
  assert.deepEqual(coverageRange('PREVIOUS_MONTH', '2026-01-05'), { from: '2025-12-01', to: '2025-12-31' });
});

test('CSV quoting and formula protection', () => {
  const csv = toCsv(
    ['Name', 'Note', 'Amount'],
    [
      ['Oakwood, Co.', 'He said "ok"', 1200.5],
      ['=SUM(A1)', '-5', -5],
    ],
  );
  assert.equal(csv, 'Name,Note,Amount\r\n"Oakwood, Co.","He said ""ok""",1200.5\r\n\'=SUM(A1),\'-5,-5\r\n');
});
