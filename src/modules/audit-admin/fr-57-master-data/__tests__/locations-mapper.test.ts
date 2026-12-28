import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toLocations, withDescendants } from '../api/locations-mapper.ts';

const rows = [
  { id: 2, code: 'R1', name: 'Rack 1', type: 'RACK', parentId: 1, capacityM3: 60, active: true, version: 0 },
  { id: 1, code: 'ST', type: 'WAREHOUSE', active: true, version: 3 },
  { id: 3, code: 'OLD', name: 'Old bay', active: false, version: 1 },
];

test('rows are sorted by code, with stock held here and inside, and gaps filled', () => {
  const list = toLocations(rows, [
    { id: 1, totalOnHandM3: 12.5 },
    { id: 2, totalOnHandM3: 12.5 },
  ]);
  assert.deepEqual(
    list.map((l) => [l.code, l.name, l.parentId, l.capacityM3, l.inUseM3]),
    [
      ['OLD', 'Old bay', null, null, 0],
      ['R1', 'Rack 1', 1, 60, 12.5],
      ['ST', 'ST', null, null, 12.5],
    ],
  );
});

test('a location and everything inside it cannot become its parent', () => {
  const list = toLocations([...rows, { id: 4, code: 'S1', parentId: 2, active: true, version: 0 }], []);
  assert.deepEqual([...withDescendants(list, 1)].sort(), [1, 2, 4]);
  assert.deepEqual([...withDescendants(list, 3)], [3]);
});
