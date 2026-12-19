import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isApiPath, isPublicPath } from '../session.ts';

test('backend calls are never redirected to the login page', () => {
  assert.equal(isApiPath('/api/v1/auth/login'), true);
  assert.equal(isApiPath('/api/v1/auth/csrf'), true);
  assert.equal(isApiPath('/api/health'), true);
  assert.equal(isApiPath('/apiary'), false);
  assert.equal(isApiPath('/dashboard'), false);
});

test('only the listed pages are public', () => {
  assert.equal(isPublicPath('/'), true);
  assert.equal(isPublicPath('/login'), true);
  assert.equal(isPublicPath('/reset-password/abc'), true);
  assert.equal(isPublicPath('/dashboard'), false);
});
