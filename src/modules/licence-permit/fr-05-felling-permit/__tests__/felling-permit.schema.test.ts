import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DRAFT_FIELDS,
  emptyValues,
  STEP_FIELDS,
  toPermitInput,
  validatePermit,
} from '../schemas/felling-permit.schema.ts';
import type { FellingPermitFormValues, PermitFormOptions } from '../types/felling-permit.types.ts';

const options: PermitFormOptions = {
  licences: [
    { licenceNo: 'LIC-OK', holder: 'Dealer', expiresOn: '2027-06-30' },
    { licenceNo: 'LIC-OLD', holder: 'Old', expiresOn: '2025-12-31' },
  ],
  authorities: ['Forest Department'],
  sites: [{ name: 'Site A', lots: ['Lot 1'] }],
  species: ['Teak', 'Mahogany', 'Ebony'],
  protectedSpecies: ['Ebony'],
  volumeMethod: 'SMALIAN',
};
const today = '2026-12-08';

const valid = (over: Partial<FellingPermitFormValues> = {}): FellingPermitFormValues => ({
  ...emptyValues(),
  permitNo: 'FP-2026-007',
  licenceNo: 'LIC-OK',
  issuedBy: 'Forest Department',
  validFrom: '2026-12-10',
  validUntil: '2027-06-30',
  site: 'Site A',
  lots: ['Lot 1'],
  species: ['Teak'],
  quotaM3: '120',
  ...over,
});

test('a complete permit passes', () => {
  assert.deepEqual(validatePermit(valid(), options, today), {});
});

test('a draft only needs the permit number', () => {
  assert.deepEqual(validatePermit({ ...emptyValues(), permitNo: 'FP-2026-007' }, options, today, DRAFT_FIELDS), {});
});

test('BR-06: expired licence, or licence ending before the permit', () => {
  assert.equal(
    validatePermit(valid({ licenceNo: 'LIC-OLD' }), options, today).licenceNo,
    'fellingPermit.errors.LICENCE_EXPIRED',
  );
  assert.equal(
    validatePermit(valid({ validUntil: '2027-07-01' }), options, today).licenceNo,
    'fellingPermit.errors.LICENCE_ENDS_BEFORE_PERMIT',
  );
});

test('BR-02: a protected species is refused', () => {
  assert.equal(
    validatePermit(valid({ species: ['Teak', 'ebony'] }), options, today).species,
    'fellingPermit.errors.SPECIES_PROTECTED',
  );
});

test('per-species quotas must add up to the total', () => {
  const values = valid({ species: ['Teak', 'Mahogany'], speciesQuotas: { Teak: '80', Mahogany: '30' } });
  assert.equal(
    validatePermit(values, options, today, STEP_FIELDS[2]).speciesQuotas,
    'fellingPermit.validation.speciesQuotaSum',
  );
  values.speciesQuotas.Mahogany = '40';
  assert.deepEqual(validatePermit(values, options, today, STEP_FIELDS[2]), {});
});

test('dates and permit number format', () => {
  const errors = validatePermit(
    valid({ permitNo: 'per 14', validFrom: '2027-01-01', validUntil: '2026-12-31' }),
    options,
    today,
  );
  assert.equal(errors.permitNo, 'fellingPermit.validation.permitNoFormat');
  assert.equal(errors.validUntil, 'fellingPermit.validation.endBeforeStart');
});

test('a single-species permit puts the whole quota on that species', () => {
  assert.deepEqual(toPermitInput(valid()).speciesQuotas, [{ species: 'Teak', quotaM3: 120 }]);
});
