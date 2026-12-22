import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { toReferenceData } from '../api/reference-mapper.ts';

describe('FR-19 reference data from the backend', () => {
  const data = toReferenceData({
    serverTime: '2026-12-17T03:00:00Z',
    permits: [
      { id: 1, permitNo: 'PER-2026-0010', lotIds: [11, 12], quotaLeftM3: 7 },
      { id: 2, permitNo: 'PER-2026-0011', lotIds: [13], quotaLeftM3: null },
    ],
    lots: [
      { id: 11, lotNo: 'L-04', siteCode: 'KAN', siteName: 'Kanneliya' },
      { id: 13, lotNo: 'L-01', siteCode: 'HIN' },
      { id: 14, lotNo: 'L-09', siteName: 'Deniyaya' },
    ],
    species: [
      { code: 'TEAK', commonName: 'Teak', isProtected: false, nameSi: 'තේක්ක', nameTa: null },
      { code: 'EBONY', commonName: 'Ebony', isProtected: true },
    ],
  });

  test('every lot is a capture site with the permit that covers it', () => {
    assert.deepEqual(data.sites, [
      { id: '11', label: 'Kanneliya – L-04', permitRef: 'PER-2026-0010' },
      { id: '13', label: 'HIN – L-01', permitRef: 'PER-2026-0011' },
      { id: '14', label: 'Deniyaya – L-09', permitRef: '' },
    ]);
  });

  test('species names fall back to empty, so the form shows English', () => {
    assert.deepEqual(data.species[0], {
      code: 'TEAK',
      names: { en: 'Teak', si: 'තේක්ක', ta: '' },
      protectedSpecies: false,
    });
    assert.equal(data.species[1].protectedSpecies, true);
  });

  test('quota left per permit number, and the server time as the fetch time', () => {
    assert.deepEqual(data.quotas, [{ permitRef: 'PER-2026-0010', quotaLeftM3: 7 }]);
    assert.equal(data.fetchedAt, '2026-12-17T03:00:00Z');
  });
});
