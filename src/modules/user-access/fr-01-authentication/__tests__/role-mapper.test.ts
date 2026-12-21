import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AREAS } from '../../../../shared/lib/auth/permissions.ts';
import {
  fromBackendArea,
  toBackendArea,
  toPermissionRows,
  toPermissionSet,
  toRoleSummary,
} from '../api/role-mapper.ts';

describe('FR-01 role mapper', () => {
  it('converts area names both ways', () => {
    assert.equal(toBackendArea('trees-felling'), 'TREES_FELLING');
    assert.equal(fromBackendArea('TREES_FELLING'), 'trees-felling');
  });

  it('turns permission rows into a permission set and skips empty or unknown areas', () => {
    const area = AREAS[0];
    const set = toPermissionSet([
      { area: toBackendArea(area), canCreate: true, canRead: true, canUpdate: false, canApprove: true },
      { area: toBackendArea(AREAS[1]), canCreate: false, canRead: false, canUpdate: false, canApprove: false },
      { area: 'NOT_AN_AREA', canRead: true },
    ]);
    assert.deepEqual(set, { [area]: 'CRA' });
  });

  it('sends one row per area so cleared areas are switched off', () => {
    const area = AREAS[0];
    const rows = toPermissionRows({ [area]: 'RU' } as never);
    assert.equal(rows.length, AREAS.length);
    assert.deepEqual(rows[0], {
      area: toBackendArea(area),
      canCreate: false,
      canRead: true,
      canUpdate: true,
      canApprove: false,
    });
    assert.ok(rows.slice(1).every((r) => !r.canCreate && !r.canRead && !r.canUpdate && !r.canApprove));
  });

  it('builds the summary the roles screen shows', () => {
    const summary = toRoleSummary(
      { id: 7, code: 'ADMIN', name: 'Administrator', isSystem: true, mfaRequired: true, userCount: 2 },
      [{ area: toBackendArea(AREAS[0]), canRead: true }],
    );
    assert.equal(summary.id, 'ADMIN');
    assert.equal(summary.label, 'Administrator');
    assert.equal(summary.builtIn, true);
    assert.equal(summary.mfaRequired, true);
    assert.equal(summary.external, false);
    assert.equal(summary.userCount, 2);
    assert.deepEqual(summary.permissions, { [AREAS[0]]: 'R' });
  });
});
