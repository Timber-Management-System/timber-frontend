import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLiveProcessingApi, estimatedVolume, hasPermission, headerRequest, inputVolume, isEditable, normalizeTimberLog, planRequest, plannedVolume, statusLabel } from '../api/liveProcessingApi.ts';
import type { AvailableLogDto, LiveOrder, PlanFields, PlannedOutputDto, ProcessingInputDto, ProcessingOrderDto, SessionDto } from '../types/live-processing.types';

const base = '/sawmill/processing-orders';
const header: ProcessingOrderDto = { id: 12, orderNo: 'PRC-2026-000012', status: 'DRAFT', draftStep: 1, version: 7, locationId: 2, operatorId: 1, plannedDate: '2026-12-19' };
const input: ProcessingInputDto = { id: 55, orderId: 12, logId: 9, volumeM3: 0.251, allocated: false, voided: false, version: 3 };
const plan: PlannedOutputDto = { id: 71, orderId: 12, product: 'Planks', grade: 'A', lengthM: 2.4, widthMm: 150, thicknessMm: 25, quantity: 20, volumeM3: 0.18, voided: false, version: 4 };
const order: LiveOrder = { header, inputs: [input], plans: [plan] };
const current: SessionDto = { id: 1, fullName: 'Dev Admin', permissions: ['PRODUCTION:READ', 'PRODUCTION:CREATE', 'PRODUCTION:UPDATE', 'PRODUCTION:APPROVE'] };
const fields: PlanFields = { product: 'Planks', grade: 'A', lengthMm: '2400', widthMm: '150', thicknessMm: '25', quantity: '20', bulkVolumeM3: '' };

type Call = { method: string; path: string; body?: unknown };
function fixture() {
  const calls: Call[] = [];
  let unavailable = false;
  let usersForbidden = false;
  const candidate: AvailableLogDto = { logId: 10, logNo: 'LOG-010', speciesId: 2, stockItemId: 100, stockLocationId: 3, volumeM3: 0.32 };
  const client = {
    async get<T>(path: string): Promise<T> {
      calls.push({ method: 'GET', path });
      if (path === '/auth/me') return current as T;
      if (path === `${base}/12`) return header as T;
      if (path === `${base}/available-logs/10`) {
        if (unavailable) throw new Error('Stock not available');
        return candidate as T;
      }
      throw new Error(`Unexpected GET ${path}`);
    },
    async list<T>(path: string, query?: Record<string, unknown>): Promise<T[]> {
      calls.push({ method: 'LIST', path, body: query });
      let rows: unknown[];
      if (path === base) rows = [header];
      else if (path === `${base}/12/inputs`) rows = [input, { ...input, id: 56, voided: true }];
      else if (path === `${base}/12/planned-outputs`) rows = [plan, { ...plan, id: 72, voided: true }];
      else if (path === '/felling/logs') rows = [
        { id: '10', logId: 'LOG-010', status: 'ACTIVE', stage: 'RECEIVED', volumeM3: 0.32 },
        { id: '11', logId: 'LOG-011', status: 'ACTIVE', stage: 'IN_TRANSIT' },
        { id: '13', logId: 'LOG-013', status: 'ACTIVE', stage: 'PROCESSED' },
        { id: '14', logId: 'LOG-014', status: 'VOIDED', stage: 'VOIDED' },
        { id: 15, logNo: 'LOG-015', status: 'RECEIVED', volumeM3: 0.251 },
      ];
      else if (path === '/inventory/stock-by-location/locations') rows = [
        { id: 2, code: 'MILL-01', name: 'Mill', type: 'MILL', active: true },
        { id: 3, code: 'YARD-01', name: 'Yard', type: 'YARD', active: true },
        { id: 4, code: 'MILL-02', name: 'Closed mill', type: 'MILL', active: false },
      ];
      else if (path === '/users') {
        if (usersForbidden) throw new Error('403 Forbidden');
        rows = [{ id: 2, fullName: 'Operator', status: 'ACTIVE' }, { id: 3, fullName: 'Former user', status: 'DEACTIVATED' }];
      } else throw new Error(`Unexpected LIST ${path}`);
      return rows as T[];
    },
    async post<T>(path: string, body?: unknown): Promise<T> {
      calls.push({ method: 'POST', path, body });
      return {} as T;
    },
    async put<T>(path: string, body?: unknown): Promise<T> {
      calls.push({ method: 'PUT', path, body });
      return {} as T;
    },
  };
  return {
    service: createLiveProcessingApi(client), calls,
    failStock: () => { unavailable = true; },
    forbidUsers: () => { usersForbidden = true; },
  };
}

test('status, permissions, draft editability and voided totals', () => {
  assert.equal(statusLabel('CANCELLED'), 'Cancelled');
  assert.equal(statusLabel('PLANNED'), 'Planned');
  assert.equal(statusLabel('IN_PROGRESS'), 'In Progress');
  assert.ok(hasPermission(current, 'CREATE'));
  assert.ok(!hasPermission({ ...current, permissions: ['PRODUCTION:READ'] }, 'CREATE'));
  assert.ok(isEditable(order));
  assert.ok(!isEditable({ ...order, header: { ...header, status: 'COMPLETED' } }));
  assert.ok(!isEditable({ ...order, inputs: [{ ...input, allocated: true }] }));
  assert.equal(inputVolume([input, { ...input, voided: true }]), 0.251);
  assert.equal(plannedVolume([plan, { ...plan, voided: true }]), 0.18);
});

test('draft header keeps optional fields and sends numeric IDs', () => {
  assert.deepEqual(headerRequest({ date: '', location: '', operator: '' }, 0), { draftStep: 0 });
  assert.deepEqual(headerRequest({ date: '2026-12-19', location: '2', operator: '1' }, 2, header),
    { plannedDate: '2026-12-19', locationId: 2, operatorId: 1, draftStep: 2 });
  assert.throws(() => headerRequest({ date: '', location: '', operator: '' }, 0, header), /cannot be cleared/);
  assert.throws(() => headerRequest({ date: '', location: '0', operator: '1' }, 0), /valid numeric/);
  assert.throws(() => headerRequest({ date: '', location: '', operator: '' }, 3), /Invalid draft step/);
});

test('rectangular plans convert mm to metres and omit client volume', () => {
  const body = planRequest(fields);
  assert.deepEqual(body, { product: 'Planks', grade: 'A', lengthM: 2.4, widthMm: 150, thicknessMm: 25, quantity: 20 });
  assert.ok(Math.abs((estimatedVolume(fields) ?? 0) - 0.18) < 1e-12);
  assert.throws(() => planRequest({ ...fields, quantity: '1.5' }), /quantity/);
  assert.throws(() => planRequest({ ...fields, grade: 'Z' }), /grade/);
});

test('bulk by-product sends only name, N/A grade and volume', () => {
  assert.deepEqual(planRequest({ ...fields, product: 'By-product: chips', bulkVolumeM3: '0.020' }),
    { product: 'By-product: chips', grade: 'N/A', volumeM3: 0.02 });
  assert.throws(() => planRequest({ ...fields, product: 'By-product: ', bulkVolumeM3: '0.02' }), /name/);
  assert.throws(() => planRequest({ ...fields, product: 'By-product: chips', bulkVolumeM3: '0.0001' }), /bulk volume/);
});

test('dashboard and order details use real headers and non-voided children', async () => {
  const { service } = fixture();
  assert.deepEqual(await service.dashboard(), [{ header, inputCount: 1, inputVolumeM3: 0.251 }]);
  assert.deepEqual(await service.details(12), order);
  assert.equal(await service.resolveOrderId('12'), 12);
  assert.equal(await service.resolveOrderId('PRC-2026-000012'), 12);
  await assert.rejects(service.resolveOrderId('PRC-MISSING'), /not found/);
});

test('reference options filter real active mills/users and received logs', async () => {
  const { service, forbidUsers } = fixture();
  assert.deepEqual(await service.session(), current);
  const data = await service.references(current);
  assert.deepEqual(data.mills.map((item) => item.id), [2]);
  assert.deepEqual(data.operators.map((item) => item.id), [1, 2]);
  assert.deepEqual(data.receivedLogs.map((item) => item.id), [10, 15]);
  assert.equal(data.receivedLogs[0].logNo, 'LOG-010');
  assert.equal(data.receivedLogs[0].status, 'RECEIVED');
  assert.equal(data.receivedLogs[0].volumeM3, 0.32);
  forbidUsers();
  const fallback = await service.references(current);
  assert.deepEqual(fallback.operators.map((item) => item.id), [1]);
  assert.ok(fallback.warnings.some((warning) => warning.includes('directory unavailable')));
});

test('create and update use server identifiers and current header version', async () => {
  const { service, calls } = fixture();
  const body = { plannedDate: '2026-12-19', locationId: 2, operatorId: 1, draftStep: 0 };
  await service.createDraft(body);
  await service.updateDraft(order, { ...body, draftStep: 2 });
  assert.deepEqual(calls, [
    { method: 'POST', path: base, body },
    { method: 'PUT', path: `${base}/12`, body: { ...body, draftStep: 2, version: 7 } },
  ]);
});

test('log lookup/check before add, never transmit browser-supplied volume', async () => {
  const { service, calls } = fixture();
  assert.equal(await service.resolveLog('log-010'), 10);
  assert.deepEqual(calls.at(-1), { method: 'LIST', path: '/felling/logs', body: { q: 'log-010' } });
  assert.equal(await service.resolveLog('LOG-015'), 15);
  await assert.rejects(service.resolveLog('LOG-01'), /not found/);
  assert.equal(await service.resolveLog('10'), 10);
  await service.addInput(order, 10);
  assert.deepEqual(calls.slice(-2), [
    { method: 'GET', path: `${base}/available-logs/10` },
    { method: 'POST', path: `${base}/12/inputs`, body: { logId: 10 } },
  ]);
  await assert.rejects(service.addInput(order, 9), /already selected/);
});

test('failed stock check never posts an input', async () => {
  const { service, calls, failStock } = fixture();
  failStock();
  await assert.rejects(service.addInput(order, 10), /not available/);
  assert.deepEqual(calls, [{ method: 'GET', path: `${base}/available-logs/10` }]);
});

test('output create/edit/void and input void use correct child versions', async () => {
  const { service, calls } = fixture();
  await service.savePlan(order, fields);
  await service.savePlan(order, fields, plan);
  await service.voidPlan(order, plan);
  await service.voidInput(order, input);
  const body = planRequest(fields);
  assert.deepEqual(calls, [
    { method: 'POST', path: `${base}/12/planned-outputs`, body },
    { method: 'PUT', path: `${base}/12/planned-outputs/71`, body: { ...body, version: 4 } },
    { method: 'POST', path: `${base}/12/planned-outputs/71/void`, body: { version: 4 } },
    { method: 'POST', path: `${base}/12/inputs/55/void`, body: { version: 3 } },
  ]);
});

test('cancel sends current order version and mandatory trimmed reason; released orders are not editable', async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.cancelOrder(order, '   '), /reason/);
  await service.cancelOrder(order, ' Change of plan ');
  const released = { ...order, header: { ...header, status: 'NOT_STARTED' } };
  const running = { ...order, header: { ...header, status: 'IN_PROGRESS' } };
  await assert.rejects(service.cancelOrder(running, 'Change'), /not started/);
  await assert.rejects(service.addInput(released, 10), /drafts/);
  await assert.rejects(service.updateDraft(released, { draftStep: 2 }), /drafts/);
  await assert.rejects(service.savePlan(released, fields), /drafts/);
  assert.deepEqual(calls, [{ method: 'POST', path: `${base}/12/cancel`, body: { version: 7, reason: 'Change of plan' } }]);
});

test('release, start and complete send the order version and only from the right status', async () => {
  const { service, calls } = fixture();
  const at = (status: string) => ({ ...order, header: { ...header, status } });
  await service.release(at('DRAFT'));
  await service.start(at('NOT_STARTED'));
  await service.complete(at('IN_PROGRESS'));
  await assert.rejects(service.start(at('DRAFT')), /cannot be started/);
  await assert.rejects(service.complete(at('NOT_STARTED')), /cannot be completed/);
  assert.deepEqual(calls, [
    { method: 'POST', path: `${base}/12/release`, body: { version: 7 } },
    { method: 'POST', path: `${base}/12/start`, body: { version: 7 } },
    { method: 'POST', path: `${base}/12/complete`, body: { version: 7 } },
  ]);
});

test('FR-17 page tags normalize string IDs, log numbers and lifecycle stages', () => {
  const tag = { id: '2', logId: 'TEST-FR25-LOG-20261221112351426', status: 'ACTIVE', stage: 'RECEIVED', volumeM3: 0.251 };
  const result = normalizeTimberLog(tag);
  assert.equal(result.id, 2);
  assert.equal(result.logNo, tag.logId);
  assert.equal(result.status, 'RECEIVED');
  assert.equal(result.volumeM3, 0.251);
  assert.equal(normalizeTimberLog({ ...tag, status: 'VOIDED' }).status, 'VOIDED');
  assert.equal(normalizeTimberLog({ id: 2, logNo: 'OLD-2', status: 'RECEIVED' }).logNo, 'OLD-2');
  assert.throws(() => normalizeTimberLog({ ...tag, id: 'not-numeric' }), /valid numeric/);
  assert.throws(() => normalizeTimberLog({ ...tag, logId: '' }), /missing its log number/);
});
