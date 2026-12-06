import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { buildDeliveryNote, listDeliveryNotes, verificationCode } from '../schemas/delivery-note.schema.ts';

type TripLike = Parameters<typeof buildDeliveryNote>[0];

const log = (logId: string, permit: string, volumeM3: number, lengthM = 2) => ({
  logId, treeId: 'TREE-031', fellingPermitRef: permit, fellingPermitValid: true, species: 'Teak', lengthM, volumeM3,
});

const trip = (over: Partial<TripLike> = {}): TripLike =>
  ({
    id: 'trip-017', tripCode: 'TRP-017', vehicleNo: 'WP LK-4512', driverName: 'S. Silva', originSite: 'Site A / Lot 4',
    destinationMill: 'Sawmill 1', permitRef: 'TP-0454', departedAt: '2026-11-14T07:00:00.000Z', deliveryNoteNo: 'DN-0317',
    logs: [log('LOG-101', 'PER-010', 0.284, 2.0), log('LOG-102', 'PER-010', 0.21, 1.8), log('LOG-103', 'PER-010', 0.122, 1.2)],
    ...over,
  }) as TripLike;

describe('buildDeliveryNote', () => {
  test('builds the wireframe example: 3 logs, 0.616 m³, permit TP-0454', () => {
    const note = buildDeliveryNote(trip());
    assert.ok(note);
    assert.equal(note.noteNo, 'DN-0317');
    assert.equal(note.tripCode, 'TRP-017');
    assert.equal(note.permitRef, 'TP-0454');
    assert.equal(note.issuedDate, '2026-11-14');
    assert.equal(note.totalLogs, 3);
    assert.equal(note.totalVolumeM3, 0.616);
    assert.deepEqual(note.fellingPermits, ['PER-010']);
    assert.deepEqual(note.lines.map((l) => l.position), [1, 2, 3]);
  });
  test('lists each felling permit once, sorted', () => {
    const note = buildDeliveryNote(trip({ logs: [log('A', 'PER-011', 1), log('B', 'PER-010', 1), log('C', 'PER-011', 1)] }));
    assert.deepEqual(note?.fellingPermits, ['PER-010', 'PER-011']);
  });
  test('a trip that was not dispatched has no delivery note', () => {
    assert.equal(buildDeliveryNote(trip({ deliveryNoteNo: undefined })), undefined);
  });
});

describe('listDeliveryNotes', () => {
  test('skips undispatched trips and sorts newest first', () => {
    const list = listDeliveryNotes([
      trip({ id: 'a', deliveryNoteNo: 'DN-0312', departedAt: '2026-11-07T07:00:00.000Z' }),
      trip({ id: 'b', deliveryNoteNo: undefined }),
      trip({ id: 'c', deliveryNoteNo: 'DN-0316', departedAt: '2026-11-14T07:00:00.000Z' }),
      trip({ id: 'd', deliveryNoteNo: 'DN-0317', departedAt: '2026-11-14T08:00:00.000Z' }),
    ]);
    assert.deepEqual(list.map((n) => n.noteNo), ['DN-0317', 'DN-0316', 'DN-0312']);
  });
});

describe('verificationCode', () => {
  test('carries note, trip, permit and log count', () => {
    const note = buildDeliveryNote(trip());
    assert.ok(note);
    assert.equal(verificationCode(note), 'DN:DN-0317|TRIP:TRP-017|PERMIT:TP-0454|LOGS:3');
  });
});
