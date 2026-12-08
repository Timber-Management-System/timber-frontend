import assert from 'node:assert/strict';
import { test } from 'node:test';

import { csvFileName, toCsv } from '../csv.ts';
import { inPeriod, periodRange } from '../period.ts';

test('CSV quotes commas, quotes and line breaks and blocks formulas', () => {
  const csv = toCsv(['Ref', 'Note'], [['TP-1', 'a, "b"'], ['=SUM(A1)', 'line\nbreak'], [12.5, null]]);
  assert.equal(csv, 'Ref,Note\r\nTP-1,"a, ""b"""\r\n\'=SUM(A1),"line\nbreak"\r\n12.5,\r\n');
});

test('CSV file name is safe and dated', () => {
  assert.equal(csvFileName('Transport Permits!', new Date('2026-12-09T03:00:00Z')), 'transport-permits-2026-12-09.csv');
});

test('periods cover the expected calendar days', () => {
  assert.deepEqual(periodRange('MONTH', '2026-12-09'), { from: '2026-12-01', to: '2026-12-09' });
  assert.deepEqual(periodRange('QUARTER', '2026-12-09'), { from: '2026-10-01', to: '2026-12-09' });
  assert.deepEqual(periodRange('QUARTER', '2026-02-10'), { from: '2025-12-01', to: '2026-02-10' });
  assert.deepEqual(periodRange('LAST_YEAR', '2026-12-09'), { from: '2025-01-01', to: '2025-12-31' });
});

test('inPeriod keeps items inside the range only', () => {
  const items = [{ d: '2026-11-30' }, { d: '2026-12-01T08:00:00Z' }, { d: '2026-12-10' }];
  assert.deepEqual(inPeriod(items, 'MONTH', '2026-12-09', (i) => i.d).map((i) => i.d), ['2026-12-01T08:00:00Z']);
});
