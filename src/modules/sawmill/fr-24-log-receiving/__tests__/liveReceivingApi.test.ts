import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLiveReceivingApi, receiptStatus } from '../api/liveReceivingApi.ts';
import type { ReceiptDto, ReceiptLineDto, TimberLogDto, TransportTripDto } from '../types/live-receiving.types';

const receiptPath = '/sawmill/log-receiving';
const tripsPath = '/transport/trips';
const logsPath = '/felling/logs';
const delivery: TransportTripDto = { id: 1, tripNo: 'TRP-001', status: 'DELIVERED', originSiteId: 8 };
const registered: TimberLogDto = {
  id: 11, logNo: 'LOG-011', status: 'IN_TRANSIT', felledTreeId: 4, speciesId: 2,
  lengthM: 2, midGirthCm: 125.7, volumeM3: 0.25,
};

function fixture(pageDto = false) {
  let receipt: ReceiptDto | undefined;
  const lines: ReceiptLineDto[] = [];
  const writes: { method: string; path: string; body: unknown }[] = [];
  const currentDelivery: TransportTripDto = pageDto
    ? { id: '1', tripCode: 'TEST-TRIP-20261221062247119', vehicleId: '', vehicleNo: '', driverId: '',
      driverName: '', originSite: '', status: 'DELIVERED' }
    : delivery;
  const currentLog: TimberLogDto = pageDto
    ? { id: '11', logId: 'TEST-LOG-20261221062247119', felledRecordId: '4', treeId: '',
      species: '', length: 2, diameter: 40, volumeM3: 0.251, status: 'ACTIVE', stage: 'IN_TRANSIT' }
    : registered;
  const trips = [currentDelivery, { id: 2, tripNo: 'TRP-002', status: 'IN_TRANSIT' }];
  const registeredLogs = [currentLog, { ...registered, id: 12, logNo: 'LOG-012' }];
  let failMetadata = false;

  function snapshot() {
    return receipt ? { ...receipt } : undefined;
  }

  function totals() {
    if (!receipt) throw new Error('No receipt');
    const active = lines.filter((line) => !line.voided);
    receipt = {
      ...receipt,
      totalLogs: active.length,
      totalM3: active.reduce((sum, line) => sum + (line.volumeM3 ?? 0), 0),
      status: active.length ? 'IN_PROGRESS' : 'PENDING',
      version: receipt.version + 1,
    };
  }

  const client = {
    async list(path: string, query?: Record<string, unknown>) {
      if (path === tripsPath) return [...trips];
      if (path === receiptPath) return receipt ? [snapshot()] : [];
      if (path === `${tripsPath}/1/logs`) return [{ logId: 11 }];
      if (path === `${receiptPath}/1/lines`) return lines.map((line) => ({ ...line }));
      if (path === logsPath) return registeredLogs.filter((log) => (log.logId ?? log.logNo) === query?.q);
      if (path === '/master-data/species') {
        if (failMetadata) throw new Error('Forbidden');
        return [{ id: 2, nameEn: 'Teak' }];
      }
      if (path === '/inventory/stock-by-location/locations') return [
        { id: 5, type: 'YARD', code: 'Y-05', name: 'Yard', active: true },
        { id: 6, type: 'YARD', code: 'Y-06', name: 'Second yard', active: true },
        { id: 8, type: 'MILL', code: 'M-08', name: 'Mill', active: true },
        { id: 9, type: 'YARD', code: 'Y-09', name: 'Closed yard', active: false },
      ];
      throw new Error(`Unexpected list ${path}`);
    },
    async get(path: string) {
      if (path === `${tripsPath}/1`) return currentDelivery;
      if (path === `${receiptPath}/1`) return snapshot();
      if (path === `${logsPath}/11`) return currentLog;
      if (path === '/felling/felled-trees/4') {
        if (failMetadata) throw new Error('Forbidden');
        return { treeId: 3 };
      }
      throw new Error(`Unexpected get ${path}`);
    },
    async post(path: string, body: Record<string, number>) {
      writes.push({ method: 'POST', path, body });
      if (path === receiptPath) {
        receipt = {
          id: 1, receiptNo: 'LR-2026-000001', tripId: body.tripId,
          yardLocationId: body.yardLocationId, totalLogs: 0, totalM3: 0,
          logsExpected: 1, logsRejected: 0, status: 'PENDING', version: 0,
        };
        return snapshot();
      }
      if (path === `${receiptPath}/1/lines`) {
        const line = { id: 50 + lines.length, receiptId: 1, logId: body.logId,
          lengthM: 2, girthCm: 125.7, volumeM3: 0.251, voided: false, version: 0 };
        lines.push(line);
        totals();
        return { ...line };
      }
      if (path === `${receiptPath}/1/confirm`) {
        assert.ok(receipt);
        assert.equal(body.version, receipt.version);
        assert.equal(receipt.totalLogs, receipt.logsExpected);
        receipt = { ...receipt, status: 'CONFIRMED', version: receipt.version + 1, receivedAt: '2026-12-21T06:00:00Z' };
        return snapshot();
      }
      if (path === `${receiptPath}/1/lines/50/void`) {
        assert.equal(body.version, lines[0].version);
        lines[0] = { ...lines[0], voided: true, version: lines[0].version + 1 };
        totals();
        return { ...lines[0] };
      }
      throw new Error(`Unexpected post ${path}`);
    },
    async put(path: string, body: Record<string, number>) {
      writes.push({ method: 'PUT', path, body });
      if (path !== `${receiptPath}/1` || !receipt) throw new Error('Unexpected update');
      assert.equal(body.version, receipt.version);
      receipt = { ...receipt, yardLocationId: body.yardLocationId, version: receipt.version + 1 };
      return snapshot();
    },
  };
  const api = createLiveReceivingApi(client as unknown as Parameters<typeof createLiveReceivingApi>[0]);
  return { api, writes, forbidMetadata: () => { failMetadata = true; } };
}

test('dashboard includes arrived trips and excludes trips still in transit', async () => {
  const { api } = fixture();
  const [trip, ...rest] = await api.dashboard();
  assert.equal(rest.length, 0);
  assert.equal(trip.id, 'TRP-001');
  assert.equal(trip.status, 'Pending');
  assert.deepEqual(trip.logIds, ['11']);
  assert.equal(trip.live?.tripId, 1);
});

test('creates a receipt with numeric IDs and updates the yard with a version', async () => {
  const { api, writes } = fixture();
  let trip = await api.details((await api.dashboard())[0]);
  assert.deepEqual(trip.live?.yards.map((yard) => yard.id), [5, 6]);
  await assert.rejects(api.saveDetails(trip, 8), /active yard/);
  trip = await api.saveDetails(trip, 5);
  assert.equal(trip.receiptNo, 'LR-2026-000001');
  assert.deepEqual(writes[0], { method: 'POST', path: receiptPath, body: { tripId: 1, yardLocationId: 5 } });
  trip = await api.saveDetails(trip, 5);
  assert.equal(writes.length, 1);
  trip = await api.saveDetails(trip, 6);
  assert.deepEqual(writes[1], { method: 'PUT', path: `${receiptPath}/1`, body: { yardLocationId: 6, version: 0 } });
  assert.equal(trip.live?.receipt?.yardLocationId, 6);
});

test('looks up log numbers, checks the manifest and uses the server volume', async () => {
  const { api, writes } = fixture();
  let trip = await api.details((await api.dashboard())[0]);
  await assert.rejects(api.findLog(trip, 'LOG-011'), /Save receipt/);
  trip = await api.saveDetails(trip, 5);
  await assert.rejects(api.findLog(trip, 'LOG-012'), /does not belong/);
  await assert.rejects(api.findLog(trip, 'missing'), /not found/);
  const log = await api.findLog(trip, 'log-011');
  assert.equal(log.databaseId, 11);
  assert.equal(log.species, 'Teak');
  assert.equal(log.treeId, '3');
  assert.equal((await api.findLog(trip, '11')).databaseId, 11);
  trip = await api.addLog(trip, log);
  assert.deepEqual(writes[1], { method: 'POST', path: `${receiptPath}/1/lines`, body: { logId: 11 } });
  assert.equal(trip.status, 'In Progress');
  assert.equal(trip.live?.scanned[0].volume, 0.251);
  assert.equal(trip.live?.receipt?.totalM3, 0.251);
  await assert.rejects(api.findLog(trip, 'LOG-011'), /already been added/);
  await assert.rejects(api.saveDetails(trip, 6), /Remove verified logs/);
});

test('voids with the line version, no reason, and refreshes the receipt', async () => {
  const { api, writes } = fixture();
  let trip = await api.details((await api.dashboard())[0]);
  trip = await api.saveDetails(trip, 5);
  trip = await api.addLog(trip, await api.findLog(trip, 'LOG-011'));
  const log = trip.live?.scanned[0];
  assert.ok(log);
  trip = await api.removeLog(trip, log);
  assert.deepEqual(writes[2], { method: 'POST', path: `${receiptPath}/1/lines/50/void`, body: { version: 0 } });
  assert.equal(trip.status, 'Pending');
  assert.equal(trip.live?.receipt?.totalM3, 0);
  assert.deepEqual(trip.received, []);
  assert.equal(trip.live?.scanned.length, 0);
  trip = await api.addLog(trip, await api.findLog(trip, 'LOG-011'));
  assert.equal(trip.live?.scanned[0].lineId, 51);
  assert.ok(writes.every((write) => !write.path.endsWith('/confirm')));
});

test('optional metadata failures preserve verified receipt measurements', async () => {
  const { api, forbidMetadata } = fixture();
  let trip = await api.details((await api.dashboard())[0]);
  trip = await api.saveDetails(trip, 5);
  trip = await api.addLog(trip, await api.findLog(trip, 'LOG-011'));
  forbidMetadata();
  trip = await api.details(trip);
  assert.equal(trip.live?.scanned[0].species, 'Species #2');
  assert.equal(trip.live?.scanned[0].volume, 0.251);
});

test('maps confirmed and completed receipts without treating unknown statuses as editable', () => {
  const base: ReceiptDto = {
    id: 1, receiptNo: 'LR-1', tripId: 1, yardLocationId: 5, totalLogs: 1, totalM3: 0.251,
    status: 'CONFIRMED', version: 1,
  };
  assert.equal(receiptStatus(base), 'Completed');
  assert.equal(receiptStatus({ ...base, status: 'COMPLETED' }), 'Completed');
  assert.throws(() => receiptStatus({ ...base, status: 'UNKNOWN' as ReceiptDto['status'] }), /Unsupported/);
});

test('FR-20 and FR-17 page DTOs retain database ID joins and display codes through receipt writes', async () => {
  const { api, writes } = fixture(true);
  const tripCode = 'TEST-TRIP-20261221062247119';
  const logCode = 'TEST-LOG-20261221062247119';
  let rows = await api.dashboard();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, tripCode);
  assert.equal(rows[0].vehicle, '—');
  assert.equal(rows[0].driver, '—');
  assert.equal(rows[0].origin, '—');
  assert.equal(rows[0].live?.tripId, 1);
  let trip = await api.details(rows[0]);
  trip = await api.saveDetails(trip, 5);
  assert.deepEqual(writes[0].body, { tripId: 1, yardLocationId: 5 });
  rows = await api.dashboard();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].live?.receipt?.id, 1);
  const log = await api.findLog(trip, logCode.toLowerCase());
  assert.equal(log.id, logCode);
  assert.equal(log.databaseId, 11);
  assert.equal(log.length, 2);
  assert.equal(log.girthCm, 125.7);
  assert.equal(log.volume, 0.251);
  assert.equal((await api.findLog(trip, '11')).databaseId, 11);
  trip = await api.addLog(trip, log);
  assert.deepEqual(writes[1].body, { logId: 11 });
  assert.equal(trip.live?.scanned[0].id, logCode);
  assert.equal(trip.status, 'In Progress');
  await assert.rejects(api.findLog(trip, logCode), /already been added/);
  rows = await api.dashboard();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'In Progress');
  const scanned = trip.live?.scanned[0];
  assert.ok(scanned);
  trip = await api.removeLog(trip, scanned);
  assert.equal(trip.live?.scanned.length, 0);
});

test('confirms physical receiving only with all expected logs and the current receipt version', async () => {
  const { api, writes } = fixture(true);
  let trip = await api.details((await api.dashboard())[0]);
  await assert.rejects(api.confirmReceipt(trip), /Save receipt/);
  trip = await api.saveDetails(trip, 5);
  await assert.rejects(api.confirmReceipt(trip), /Verify every expected log/);
  assert.equal(writes.length, 1);
  trip = await api.addLog(trip, await api.findLog(trip, 'TEST-LOG-20261221062247119'));
  const version = trip.live?.receipt?.version;
  trip = await api.confirmReceipt(trip);
  assert.deepEqual(writes[2], { method: 'POST', path: `${receiptPath}/1/confirm`, body: { version } });
  assert.equal(trip.live?.receipt?.status, 'CONFIRMED');
  assert.equal(trip.status, 'Completed');
  assert.equal(trip.live?.scanned.length, 1);
  assert.equal((await api.dashboard())[0].status, 'Completed');
  await assert.rejects(api.confirmReceipt(trip), /Completed receipts/);
  assert.equal(writes.length, 3);
  assert.ok(writes.every((write) => write.path.startsWith(receiptPath)));
});
