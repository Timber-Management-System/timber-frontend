import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkDocumentNotExpired } from '../index.ts';

test('BR-06 a document is valid through its expiry date', () => {
  assert.equal(
    checkDocumentNotExpired({ documentRef: 'LIC-2026-001', expiresOn: '2026-12-31', onDate: '2026-12-31' }).ok,
    true,
  );
  assert.equal(
    checkDocumentNotExpired({ documentRef: 'LIC-2026-001', expiresOn: '2026-12-31', onDate: '2027-01-01' }).ok,
    false,
  );
});
