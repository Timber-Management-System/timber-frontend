import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateLicence, validateRenewal } from '../schemas/licenceValidation.ts';

const good = {
  licenceNumber: 'lic-2027-010',
  licenceType: 'SAWMILL' as const,
  issuingAuthority: 'Forest Department',
  issueDate: '2027-01-01',
  expiryDate: '2027-12-31',
  remarks: '',
};
const existing = [{ id: 'LIC-2026-001', licenceNumber: 'LIC-2026-001' }];

test('a complete new licence passes', () => {
  assert.deepEqual(validateLicence(good, existing), {});
});

test('duplicate numbers are caught whatever the case, but not against the licence itself', () => {
  assert.equal(
    validateLicence({ ...good, licenceNumber: ' lic-2026-001 ' }, existing).licenceNumber,
    'licences.error.duplicate',
  );
  assert.deepEqual(
    validateLicence({ ...good, licenceNumber: 'LIC-2026-001' }, existing, { currentId: 'LIC-2026-001' }),
    {},
  );
});

test('expiry must be after issue, and a correction needs a reason (BR-09)', () => {
  assert.equal(
    validateLicence({ ...good, expiryDate: '2026-12-31' }, existing).expiryDate,
    'licences.error.expiryBeforeIssue',
  );
  assert.equal(
    validateLicence(good, existing, { requireReason: true, reason: 'typo' }).reason,
    'licences.error.reason',
  );
  assert.equal(validateLicence({ ...good, issueDate: '2027-02-30' }, existing).issueDate, 'licences.error.dateInvalid');
});

test('a renewal must move the expiry date later', () => {
  const ok = { issueDate: '2027-01-01', expiryDate: '2028-01-01', reason: 'Renewed by the CEA on 01/01' };
  assert.deepEqual(validateRenewal(ok, '2027-01-01'), {});
  assert.equal(
    validateRenewal({ ...ok, expiryDate: '2026-12-01' }, '2027-01-01').expiryDate,
    'licences.error.renewalNotLater',
  );
  assert.equal(validateRenewal({ ...ok, reason: '' }, '2027-01-01').reason, 'licences.error.reason');
});
