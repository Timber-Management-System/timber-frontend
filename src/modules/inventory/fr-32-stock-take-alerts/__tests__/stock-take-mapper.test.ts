import { lowStockRecords, toStockItemOption } from '../api/stock-take-mapper.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shortDate, toSessionOption, toStockTakeRecord } from '../api/stock-take-mapper.ts';

test('a backend line becomes a page record', () => {
  const r = toStockTakeRecord({
    id: '17',
    sessionId: '3',
    sessionNo: 'ST-2026-0003',
    itemCode: 'FT-0110',
    speciesAndSize: 'Mahogany 50x100',
    grade: 'B',
    location: 'Rack 18',
    systemVolumeM3: 3,
    physicalVolumeM3: 2.5,
    varianceM3: -0.5,
    variancePercent: -16.67,
    minThresholdM3: 10,
    status: 'VARIANCE',
    countedBy: 'Dilini Fernando',
    countedAt: '2026-11-13T04:30:00Z',
  });
  assert.equal(r.id, '17');
  assert.equal(r.sessionId, 'ST-2026-0003');
  assert.equal(r.varianceM3, -0.5);
  assert.equal(r.countedAt, '13 Nov 2026');
  assert.equal(r.decisionReason, undefined);
});

test('sessions keep the backend id and show the session number', () => {
  const s = toSessionOption({
    id: '3',
    sessionNo: 'ST-2026-0003',
    countDate: '2026-11-13',
    locationName: 'Log yard',
    status: 'SUBMITTED',
    lineCount: 4,
  });
  assert.deepEqual(s, { id: '3', sessionNo: 'ST-2026-0003', date: '13 Nov 2026', area: 'Log yard', status: 'Active' });
  assert.equal(
    toSessionOption({ ...s, sessionNo: 'X', countDate: '2026-01-01', status: 'APPROVED', lineCount: 0 }).status,
    'Completed',
  );
  assert.equal(shortDate(null), '');
});

test('stock below its minimum is listed as low stock unless a count already shows it', () => {
  const low = toStockItemOption({ id: '3', code: 'FT-1', species: 'Teak', size: '2 m', onHandM3: 2, minThresholdM3: 5 });
  const enough = toStockItemOption({ id: 4, code: 'FT-2', onHandM3: 6, minThresholdM3: 5 });
  const unset = toStockItemOption({ id: 5, code: 'FT-3', onHandM3: 0 });
  const rows = lowStockRecords([low, enough, unset], []);
  assert.deepEqual(rows.map((row) => [row.id, row.itemCode, row.speciesAndSize, row.status]), [
    ['low-3', 'FT-1', 'Teak · 2 m', 'LOW_STOCK'],
  ]);
  assert.deepEqual(lowStockRecords([low], rows), []);
});
