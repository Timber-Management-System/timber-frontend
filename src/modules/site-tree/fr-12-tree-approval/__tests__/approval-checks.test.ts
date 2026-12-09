import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { allPassed, approvalChecks, baseSpecies, freeQuota, reasonOk } from '../schemas/approval-checks.ts';

const permit = {
  reference: 'FP-2026-003',
  status: 'ACTIVE',
  validUntil: '2027-03-31',
  species: ['Hora', 'Teak'],
  allocatedM3: 65,
  usedM3: 26.8,
};
const tree = {
  species: 'Teak',
  volumeM3: 1.6,
  girthCm: 150,
  heightM: 18,
  photo: 'tree-031.jpg',
  latitude: 7.25,
  longitude: 80.35,
  surveyedBy: 'Kasun Silva',
  isProtected: false,
  permitId: 'FP-2026-003',
  permit,
  committedM3: 10,
  today: '2026-12-09',
  approver: 'Asela Silva',
};
const failed = (input: typeof tree) =>
  approvalChecks(input)
    .filter((c) => !c.passed)
    .map((c) => c.key);

describe('FR-12 approval checks', () => {
  it('passes a complete tree on an active permit with quota left', () => {
    assert.equal(allPassed(approvalChecks(tree)), true);
    assert.equal(freeQuota(permit, 10), 28.2);
  });

  it('blocks protected species, expired permits and species not on the permit', () => {
    assert.deepEqual(failed({ ...tree, isProtected: true }), ['notProtected']);
    assert.deepEqual(failed({ ...tree, today: '2027-04-01' }), ['validPermit']);
    assert.deepEqual(failed({ ...tree, species: 'Mahogany' }), ['speciesOnPermit']);
  });

  it('counts trees already approved on the permit against the quota (BR-01)', () => {
    assert.deepEqual(failed({ ...tree, committedM3: 37 }), ['quotaEnough']);
  });

  it('needs a photo, a GPS point and a second person (BR-07)', () => {
    assert.deepEqual(failed({ ...tree, photo: '', latitude: 0, longitude: 0 }), ['photoGps']);
    assert.deepEqual(failed({ ...tree, approver: 'Kasun Silva' }), ['independentReviewer']);
  });

  it('reads the base species name and checks the reason length', () => {
    assert.equal(baseSpecies('Ebony (Kaluwara)'), 'Ebony');
    assert.equal(reasonOk('too short'), false);
    assert.equal(reasonOk('Photo does not show the crown'), true);
  });
});
