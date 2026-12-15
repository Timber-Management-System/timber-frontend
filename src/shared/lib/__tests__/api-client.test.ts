import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { api, ApiError, buildUrl, isPage, itemsOf, newIdempotencyKey } from '../api-client.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  Reflect.deleteProperty(globalThis, 'document');
});

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: Array<{ status: number; body?: unknown; setCookie?: string }>): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    const next = responses.shift() ?? { status: 200 };
    if (next.setCookie) (globalThis as { document?: { cookie: string } }).document = { cookie: next.setCookie };
    const text = next.body === undefined ? '' : JSON.stringify(next.body);
    return new Response(text, { status: next.status });
  }) as typeof fetch;
  return calls;
}

const header = (call: Call, name: string) => new Headers(call.init.headers).get(name);

test('itemsOf accepts arrays, pages and nothing', () => {
  assert.deepEqual(itemsOf([1, 2]), [1, 2]);
  assert.deepEqual(itemsOf({ items: [3], page: 1, pageSize: 20, totalItems: 1 }), [3]);
  assert.deepEqual(itemsOf(undefined), []);
  assert.equal(isPage({ items: [] }), true);
  assert.equal(isPage([1]), false);
});

test('buildUrl puts paths under /api/v1 and skips empty query values', () => {
  const url = buildUrl('/sales/quotations', { q: 'teak', status: '', page: 2, none: undefined });
  assert.equal(url.pathname, '/api/v1/sales/quotations');
  assert.equal(url.search, '?q=teak&page=2');
});

test('ApiError exposes the backend error body', () => {
  const err = new ApiError(422, 'x', { code: 'PERMIT_QUOTA_EXCEEDED', message: 'No quota left', traceId: 't1' });
  assert.equal(err.code, 'PERMIT_QUOTA_EXCEEDED');
  assert.equal(err.serverMessage, 'No quota left');
  assert.equal(err.traceId, 't1');
  assert.deepEqual(new ApiError(500, 'x', 'oops').fieldErrors, []);
});

test('idempotency keys are UUIDs', () => {
  assert.match(newIdempotencyKey(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('a POST fetches the CSRF cookie first and sends it with an Idempotency-Key', async () => {
  const calls = fakeFetch([
    { status: 200, body: { token: 'masked' }, setCookie: 'XSRF-TOKEN=raw-token' },
    { status: 201, body: { id: 1 } },
  ]);
  const out = await api.post<{ id: number }>('/sales/customers', { name: 'A' });
  assert.deepEqual(out, { id: 1 });
  assert.ok(calls[0].url.endsWith('/api/v1/auth/csrf'));
  assert.equal(header(calls[1], 'X-XSRF-TOKEN'), 'raw-token');
  assert.ok(header(calls[1], 'Idempotency-Key'));
});

test('CSRF_INVALID is retried once with a fresh token and the same Idempotency-Key', async () => {
  (globalThis as { document?: { cookie: string } }).document = { cookie: 'XSRF-TOKEN=old' };
  const calls = fakeFetch([
    { status: 403, body: { code: 'CSRF_INVALID', message: 'bad token' } },
    { status: 200, body: {}, setCookie: 'XSRF-TOKEN=new' },
    { status: 200, body: { ok: true } },
  ]);
  await api.post('/sales/customers', {});
  assert.equal(calls.length, 3);
  assert.equal(header(calls[0], 'X-XSRF-TOKEN'), 'old');
  assert.equal(header(calls[2], 'X-XSRF-TOKEN'), 'new');
  assert.equal(header(calls[0], 'Idempotency-Key'), header(calls[2], 'Idempotency-Key'));
});

test('errors carry the backend code and message', async () => {
  fakeFetch([{ status: 404, body: { code: 'NOT_FOUND', message: 'Permit 9 was not found' } }]);
  await assert.rejects(api.get('/licence-permit/felling-permits/9'), (err: unknown) => {
    assert.ok(err instanceof ApiError);
    assert.equal(err.status, 404);
    assert.equal(err.code, 'NOT_FOUND');
    assert.equal(err.message, 'Permit 9 was not found');
    return true;
  });
});

test('api.list follows the pages until every row is read', async () => {
  const calls = fakeFetch([
    { status: 200, body: { items: [1, 2], page: 1, pageSize: 2, totalItems: 3 } },
    { status: 200, body: { items: [3], page: 2, pageSize: 2, totalItems: 3 } },
  ]);
  assert.deepEqual(await api.list<number>('/x', { status: 'ACTIVE' }), [1, 2, 3]);
  assert.equal(new URL(calls[1].url).searchParams.get('page'), '2');
  assert.equal(new URL(calls[1].url).searchParams.get('status'), 'ACTIVE');
});
