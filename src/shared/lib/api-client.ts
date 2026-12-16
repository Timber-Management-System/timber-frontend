/**
 * The ONE place that talks to the backend (Spring Boot REST API).
 * Module code calls these helpers from its own `api/` folder, never `fetch` directly.
 *
 *   import { api } from '@/shared/lib/api-client';
 *   const permits = await api.list<Permit>('/licence-permit/felling-permits');
 *
 * Endpoint paths come from the backend contract (SDD section 10). Don't invent them: ask the backend team.
 *
 * What this client does for every call, so module code never has to:
 *   - sends the login session cookie (credentials: 'include');
 *   - CSRF: on POST / PUT / PATCH it sends the XSRF-TOKEN cookie back in the X-XSRF-TOKEN header, fetching the
 *     cookie from GET /auth/csrf first when there is none, and retries once if the backend says CSRF_INVALID;
 *   - Idempotency-Key: every POST carries a fresh UUID (or the one you pass), so a retried create is not saved twice;
 *   - errors: a non-2xx answer throws ApiError with the backend's { code, message, fieldErrors, traceId }.
 *
 * The browser calls /api/v1 on its own origin; next.config.ts rewrites it to the backend (BACKEND_URL), so the
 * session and CSRF cookies are first-party (PDD section 9). NEXT_PUBLIC_API_URL can still point straight at a
 * backend, for example http://localhost:8080/api/v1.
 */

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? '/api/v1').replace(/\/+$/, '');

/**
 * true = every module uses its built-in mock data (no backend needed).
 * Controlled by NEXT_PUBLIC_USE_MOCK_API in .env.local / Vercel. Anything except "false" means mock.
 */
export const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false';
const TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? 30000);

const CSRF_COOKIE = 'XSRF-TOKEN';
const CSRF_HEADER = 'X-XSRF-TOKEN';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH']);

/** One invalid field from the backend: shown under that field. */
export interface FieldError {
  field: string;
  message: string;
}

/** The one error body the backend returns (SDD section 11). */
export interface ApiErrorBody {
  code: string;
  message: string;
  fieldErrors?: FieldError[];
  traceId?: string;
}

/** Thrown when the backend answers with an error status (4xx / 5xx). */
export class ApiError extends Error {
  readonly status: number;
  /** Parsed error body from the backend, if any. */
  readonly body?: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }

  /** Stable backend error code (for example PERMIT_QUOTA_EXCEEDED), if the body had one. */
  get code(): string | undefined {
    return isErrorBody(this.body) ? this.body.code : undefined;
  }

  /** Message written for the user by the backend, if the body had one. */
  get serverMessage(): string | undefined {
    return isErrorBody(this.body) ? this.body.message : undefined;
  }

  get fieldErrors(): FieldError[] {
    return isErrorBody(this.body) ? (this.body.fieldErrors ?? []) : [];
  }

  get traceId(): string | undefined {
    return isErrorBody(this.body) ? this.body.traceId : undefined;
  }
}

export function isErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null && typeof (value as ApiErrorBody).code === 'string';
}

/** The backend's paged list body (SDD 10.1). `page` is 1-based. */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
}

export function isPage<T>(value: unknown): value is Page<T> {
  return typeof value === 'object' && value !== null && Array.isArray((value as Page<T>).items);
}

/** Plain array whether the backend sent an array or a page. */
export function itemsOf<T>(value: T[] | Page<T> | undefined | null): T[] {
  if (Array.isArray(value)) return value;
  if (isPage<T>(value)) return value.items;
  return [];
}

type Query = Record<string, string | number | boolean | undefined | null>;

type RequestOptions = Omit<RequestInit, 'body' | 'method'> & {
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as multipart/form-data (file uploads). */
  form?: FormData;
  /** Added to the URL as ?key=value. Empty values are skipped. */
  query?: Query;
  /** Reuse a key when you retry the same create yourself (POST only). A fresh UUID is used otherwise. */
  idempotencyKey?: string;
};

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

/** Asks the backend to set the XSRF-TOKEN cookie (GET /auth/csrf) and returns its value. */
async function fetchCsrfToken(): Promise<string | undefined> {
  await fetch(buildUrl('/auth/csrf'), { credentials: 'include', headers: { Accept: 'application/json' } }).catch(
    () => undefined,
  );
  return readCookie(CSRF_COOKIE);
}

let csrfRequest: Promise<string | undefined> | null = null;

async function csrfToken(forceRefresh: boolean): Promise<string | undefined> {
  const existing = forceRefresh ? undefined : readCookie(CSRF_COOKIE);
  if (existing) return existing;
  csrfRequest ??= fetchCsrfToken().finally(() => {
    csrfRequest = null;
  });
  return csrfRequest;
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // Fallback for very old browsers: RFC 4122 version 4 layout from Math.random.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function buildUrl(path: string, query?: Query): URL {
  const url = new URL(
    `${BASE_URL}${path}`,
    typeof window === 'undefined' ? 'http://localhost' : window.location.origin,
  );
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  return url;
}

async function send(method: string, path: string, options: RequestOptions, csrfRetry: boolean): Promise<Response> {
  const { json, form, query, headers, idempotencyKey, ...rest } = options;
  const extra: Record<string, string> = {};
  if (UNSAFE.has(method)) {
    const token = await csrfToken(csrfRetry);
    if (token) extra[CSRF_HEADER] = token;
  }
  if (method === 'POST') extra['Idempotency-Key'] = idempotencyKey ?? newIdempotencyKey();

  return fetch(buildUrl(path, query), {
    ...rest,
    method,
    credentials: 'include', // the backend login session travels as a cookie
    headers: {
      Accept: 'application/json',
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...extra,
      ...headers,
    },
    body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    signal: rest.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  // The same key on the retry: the first attempt was refused before it reached the database.
  const opts =
    method === 'POST' ? { ...options, idempotencyKey: options.idempotencyKey ?? newIdempotencyKey() } : options;
  let response = await send(method, path, opts, false);
  let data = await bodyOf(response);

  if (response.status === 403 && UNSAFE.has(method) && isErrorBody(data) && data.code === 'CSRF_INVALID') {
    response = await send(method, path, opts, true);
    data = await bodyOf(response);
  }

  if (!response.ok) {
    const message =
      isErrorBody(data) && data.message ? data.message : `${method} ${path} failed with ${response.status}`;
    throw new ApiError(response.status, message, data);
  }
  return data as T;
}

async function bodyOf(response: Response): Promise<unknown> {
  const text = await response.text();
  return text ? safeJson(text) : undefined;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Downloads a file (PDF, CSV) with the session and returns it as a Blob. */
async function download(path: string, query?: Query): Promise<Blob> {
  const response = await fetch(buildUrl(path, query), {
    credentials: 'include',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const data = await bodyOf(response);
    throw new ApiError(response.status, `GET ${path} failed with ${response.status}`, data);
  }
  return response.blob();
}

/** Largest page the backend serves (SDD 10.1). */
const MAX_PAGE_SIZE = 100;
/** Safety stop for api.list: 50 pages x 100 rows. Screens that need more must page themselves. */
const MAX_PAGES = 50;

/**
 * Every row of a list endpoint as a plain array: follows the backend's pages (pageSize 100).
 * Also accepts endpoints that already answer with an array.
 */
async function list<T>(path: string, query: Query = {}, options: Omit<RequestOptions, 'query'> = {}): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await request<T[] | Page<T>>('GET', path, {
      ...options,
      query: { pageSize: MAX_PAGE_SIZE, ...query, page },
    });
    if (!isPage<T>(data)) return itemsOf(data);
    rows.push(...data.items);
    if (data.items.length === 0 || rows.length >= data.totalItems) break;
  }
  return rows;
}

/**
 * There is intentionally no `delete` helper: records tied to a permit can't be deleted (BR-09).
 * Corrections are logged adjustments, so use `post` to the adjustment endpoint instead.
 */
export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, options),
  /** Every row of a paged list endpoint (see `list` above). */
  list,
  post: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('POST', path, { ...options, json }),
  put: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('PUT', path, { ...options, json }),
  /** POST a file (multipart/form-data): `api.upload('/x/1/documents', formWith(file))`. */
  upload: <T>(path: string, form: FormData, options?: RequestOptions) => request<T>('POST', path, { ...options, form }),
  patch: <T>(path: string, json?: unknown, options?: RequestOptions) => request<T>('PATCH', path, { ...options, json }),
  /** GET a file (PDF, CSV) as a Blob. */
  download,
};
