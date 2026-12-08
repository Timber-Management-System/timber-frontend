import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkTransportDocuments } from '../index.ts';

const ok = {
  transportPermitRef: 'TP-2026-014',
  permitValidUntil: '2026-12-31',
  deliveryNoteRef: 'DN-0101',
  tripDate: '2026-12-08',
};

test('passes with a valid permit and delivery note', () => {
  assert.equal(checkTransportDocuments(ok).ok, true);
  assert.equal(checkTransportDocuments({ ...ok, tripDate: '2026-12-31' }).ok, true, 'valid through the last day');
});

test('blocks a missing or expired permit and a missing delivery note', () => {
  const code = (r: ReturnType<typeof checkTransportDocuments>) => (r.ok ? 'OK' : r.code);
  assert.equal(code(checkTransportDocuments({ ...ok, transportPermitRef: '' })), 'TRANSPORT_PERMIT_MISSING');
  assert.equal(code(checkTransportDocuments({ ...ok, tripDate: '2027-01-01' })), 'TRANSPORT_PERMIT_EXPIRED');
  assert.equal(code(checkTransportDocuments({ ...ok, permitValidFrom: '2026-12-10' })), 'TRANSPORT_PERMIT_NOT_STARTED');
  assert.equal(code(checkTransportDocuments({ ...ok, deliveryNoteRef: null })), 'DELIVERY_NOTE_MISSING');
});
