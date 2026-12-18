import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toTraceRecord, traceDate } from '../api/trace-mapper.ts';
import type { ApiCustodyChain } from '../types/traceability.types.ts';

const chain: ApiCustodyChain = {
  br03Compliant: true,
  permit: { id: 1, permitNo: 'FP-1', status: 'ACTIVE', validFrom: '2026-10-12', issuingOfficer: 'K. Dissanayake' },
  tree: {
    id: 2,
    treeNo: 'TR-1',
    lotNo: 'LOT-B',
    siteName: 'Kurunegala',
    speciesName: 'Teak',
    scientificName: 'Tectona grandis',
    girthCm: 185,
    heightM: 14.2,
    latitude: 7.4863,
    longitude: 80.3623,
    surveyedOn: '2026-10-18',
  },
  felledTree: { id: 3, workOrderNo: 'WO-1', felledOn: '2026-10-25', totalVolumeM3: 1.2 },
  log: { id: 4, logNo: 'LOG-1', qrCode: 'QR-1', grade: 'A', volumeM3: 0.63, status: 'ACTIVE' },
  trip: {
    id: 5,
    tripNo: 'TRP-1',
    transportPermitNo: 'TP-1',
    departedAt: '2026-10-28T02:00:00Z',
    arrivedAt: '2026-10-28T08:30:00Z',
  },
  receipt: { id: 6, receiptNo: 'RCP-1', yardLocationName: 'Yard A', receivedAt: '2026-10-28T09:00:00Z', totalM3: 0.63 },
};

test('maps a backend chain to the page record', () => {
  const r = toTraceRecord(chain, 'LOG-1');
  assert.equal(r.queryCode, 'LOG-1');
  assert.equal(r.entityType, 'LOG');
  assert.equal(r.species, 'Teak (Tectona grandis)');
  assert.equal(r.fellingPermitId, 'FP-1');
  assert.equal(r.transportPermitId, 'TP-1');
  assert.equal(r.approvingOfficer, 'K. Dissanayake');
  assert.equal(r.girthAndHeight, '1.85 m girth • 14.2 m height');
  assert.equal(r.currentLocation, 'Yard A');
  assert.equal(r.surveyDate, '18 Oct 2026');
  assert.deepEqual(
    r.custodySteps.map((s) => s.status),
    ['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED', 'IN_PROGRESS'],
  );
  assert.equal(r.events[0].stageKey, 'traceability.timeline.stage.permitValid');
  assert.equal(r.events.at(-1)?.stageKey, 'traceability.timeline.stage.received');
  assert.equal(r.events.find((e) => e.stageKey?.endsWith('arrived'))?.timestamp, '28 Oct 2026 14:00');
});

test('a permit search is shown as a permit, a broken chain as BR-03 pending', () => {
  assert.equal(toTraceRecord(chain, 'fp-1').entityType, 'PERMIT');
  const broken = toTraceRecord({ br03Compliant: false, log: { id: 9, logNo: 'LOG-9' } }, 'LOG-9');
  assert.equal(broken.br03Compliant, false);
  assert.equal(broken.fellingPermitId, '—');
  assert.equal(broken.custodySteps[0].status, 'PENDING');
});

test('dates use the page style', () => {
  assert.equal(traceDate('2026-01-05'), '05 Jan 2026');
  assert.equal(traceDate(null), '—');
});
