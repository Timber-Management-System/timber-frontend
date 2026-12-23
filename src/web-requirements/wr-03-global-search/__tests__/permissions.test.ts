import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { PermissionSet } from '@/shared/lib/auth/permissions';

import { allowedGroups, canReadGroup, GROUP_AREA } from '../utils/permissions.ts';

test('maps each search group to its page area', () => {
  assert.equal(GROUP_AREA.permits, 'licences-permits');
  assert.equal(GROUP_AREA.trees, 'trees-felling');
  assert.equal(GROUP_AREA.logs, 'trees-felling');
  assert.equal(GROUP_AREA.trips, 'transport');
  assert.equal(GROUP_AREA.orders, 'customers-sales');
  assert.equal(GROUP_AREA.customers, 'customers-sales');
});

test('keeps only groups the role may read', () => {
  const permissions: PermissionSet = { 'licences-permits': 'R', 'customers-sales': 'R' };
  assert.deepEqual(allowedGroups(permissions), ['permits', 'orders', 'customers']);
  assert.equal(canReadGroup(permissions, 'trees'), false);
});

test('trees permission allows both trees and logs', () => {
  assert.deepEqual(allowedGroups({ 'trees-felling': 'R' }), ['trees', 'logs']);
});

test('a create-only permission does not allow search', () => {
  assert.deepEqual(allowedGroups({ 'trees-felling': 'C' }), []);
});

test('accepts backend authority strings from the session', () => {
  const permissions = ['LICENCES_PERMITS:READ', 'TRANSPORT:READ'];
  assert.deepEqual(allowedGroups(permissions), ['permits', 'trips']);
});

test('no permissions or not signed in shows no groups', () => {
  assert.deepEqual(allowedGroups(undefined), []);
  assert.deepEqual(allowedGroups({}), []);
  assert.deepEqual(allowedGroups([]), []);
});
