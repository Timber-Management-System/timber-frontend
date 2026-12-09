import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkWageDeadline,
  crewSummaries,
  grossPay,
  netPay,
  wageProblems,
  weekEnd,
  weekStart,
} from '../utils/wages.ts';

const w = { daysWorked: 5, dailyRate: 3_000, otHours: 4, otRate: 500, allowances: 1_000, deductions: 2_500 };

test('gross and net pay', () => {
  assert.equal(grossPay(w), 18_000);
  assert.equal(netPay(w), 15_500);
  assert.equal(netPay({ ...w, deductions: 50_000 }), 0);
});

test('weeks run Monday to Sunday', () => {
  assert.equal(weekStart('2026-12-08'), '2026-12-07'); // Tuesday → Monday
  assert.equal(weekStart('2026-12-13'), '2026-12-07'); // Sunday → same week
  assert.equal(weekEnd('2026-12-07'), '2026-12-13');
});

test('number checks', () => {
  assert.deepEqual(wageProblems(w), []);
  assert.deepEqual(wageProblems({ ...w, daysWorked: 8 }), ['wages.errors.TOO_MANY_DAYS']);
  assert.ok(wageProblems({ ...w, dailyRate: -1 }).includes('wages.errors.NEGATIVE'));
  assert.ok(wageProblems({ ...w, deductions: 20_000 }).includes('wages.errors.DEDUCTIONS_TOO_HIGH'));
});

test('BR-10: wages for a week can be entered up to 7 days after it ends', () => {
  assert.equal(checkWageDeadline('2026-12-06', '2026-12-08').ok, true);
  assert.equal(checkWageDeadline('2026-12-13', '2026-12-08').ok, true); // week still running
  const late = checkWageDeadline('2026-11-22', '2026-12-08');
  assert.equal(!late.ok && late.code, 'ENTRY_TOO_LATE');
});

test('crew summary gives labour cost per m³', () => {
  const rows = [
    { ...w, crew: 'SAWMILL' as const, workerId: 'a' },
    { ...w, crew: 'SAWMILL' as const, workerId: 'b' },
  ];
  const sawmill = crewSummaries(rows, { SAWMILL: 12 }).find((s) => s.crew === 'SAWMILL')!;
  assert.equal(sawmill.workers, 2);
  assert.equal(sawmill.gross, 36_000);
  assert.equal(sawmill.costPerM3, 3_000);
  assert.equal(crewSummaries(rows, {}).find((s) => s.crew === 'YARD')!.costPerM3, 0);
});
