import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchColumns, parseCsv, TEMPLATE_HEADERS, toImportRows } from '../api/import-format.ts';
import { volumeM3 } from '../api/size-volume.ts';

test('quoted cells keep commas, quotes and line breaks, and ; files are read too', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n'), [
    ['a', 'b'],
    ['x, y', 'say "hi"\nthere'],
  ]);
  assert.deepEqual(parseCsv('a;b\n1;2'), [
    ['a', 'b'],
    ['1', '2'],
  ]);
});

test('the template columns are matched and empty lines are left out', () => {
  const headers = Object.values(TEMPLATE_HEADERS);
  const match = matchColumns(headers);
  assert.deepEqual(Object.values(match), [0, 1, 2, 3, 4, 5]);
  const rows = toImportRows([headers, ['TEK', ' Teak '], ['', ''], ['JAK', 'Jak', '', 'Yes']], match);
  assert.deepEqual(
    rows.map((r) => [r.row, r.code, r.nameEn, r.protectedText]),
    [
      [2, 'TEK', 'Teak', ''],
      [4, 'JAK', 'Jak', 'Yes'],
    ],
  );
  assert.equal(matchColumns(['Density']).code, -1);
});

test('the volume of one piece is rounded to 4 places', () => {
  assert.equal(volumeM3(25, 100, 3000), 0.0075);
  assert.equal(volumeM3(50, 150, 3000), 0.0225);
  assert.equal(volumeM3(undefined, 150, 3000), undefined);
});
