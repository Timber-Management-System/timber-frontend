import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DEFAULT_PERMISSIONS, roleCanOpenPath } from '../permissions.ts';

test('customers only open the portal and their profile', () => {
  const p = DEFAULT_PERMISSIONS.CUSTOMER;
  for (const path of ['/portal', '/portal/', '/portal/invoices/inv-1', '/user-access/profile']) {
    assert.equal(roleCanOpenPath('CUSTOMER', p, path), true, path);
  }
  for (const path of ['/dashboard', '/search', '/audit-admin/notifications', '/sales/customers', '/portalx']) {
    assert.equal(roleCanOpenPath('CUSTOMER', p, path), false, path);
  }
});

test('staff keep the permission matrix and the open pages', () => {
  assert.equal(roleCanOpenPath('SALES', DEFAULT_PERMISSIONS.SALES, '/dashboard'), true);
  assert.equal(roleCanOpenPath('SALES', DEFAULT_PERMISSIONS.SALES, '/sales/customers'), true);
  assert.equal(roleCanOpenPath('SALES', DEFAULT_PERMISSIONS.SALES, '/finance/wages'), true); // finance R; page hides amounts
  assert.equal(roleCanOpenPath('FIELD_TEAM', DEFAULT_PERMISSIONS.FIELD_TEAM, '/finance/wages'), false);
});
