import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkExportDocuments } from '../index.ts';

const required = ['EXPORT_PERMIT', 'PHYTOSANITARY'];

test('needs every required document approved and in date', () => {
  const docs = [
    { type: 'EXPORT_PERMIT', status: 'APPROVED', expiresOn: '2026-12-31' },
    { type: 'PHYTOSANITARY', status: 'APPROVED' },
  ];
  assert.equal(checkExportDocuments({ documents: docs, dispatchDate: '2026-12-08', required }).ok, true);
  const expired = checkExportDocuments({ documents: docs, dispatchDate: '2027-01-02', required });
  assert.equal(!expired.ok && expired.code, 'EXPORT_DOCUMENT_EXPIRED');
  const pending = checkExportDocuments({
    documents: [docs[0], { type: 'PHYTOSANITARY', status: 'PENDING' }],
    dispatchDate: '2026-12-08',
    required,
  });
  assert.equal(!pending.ok && pending.code, 'EXPORT_DOCUMENT_MISSING');
});
