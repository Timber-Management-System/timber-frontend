const BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const API_BASE_PATH = BASE_URL.startsWith('http')
  ? new URL(BASE_URL).pathname.replace(/\/$/, '')
  : BASE_URL.replace(/\/$/, '');

const API_ORIGIN = BASE_URL.startsWith('http')
  ? new URL(BASE_URL).origin
  : undefined;

export const USE_MOCK_API = process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false';
const TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? 30000);

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = Omit<RequestInit, 'body' | 'method'> & {
  json?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
};

function buildUrl(path: string): URL {
  const normalizedPath = path.startsWith(API_BASE_PATH)
    ? path
    : `${API_BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`;

  const origin = API_ORIGIN ??
    (typeof window === 'undefined' ? 'http://localhost' : window.location.origin);

  return new URL(normalizedPath, origin);
}

function readCookie(name: string): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));

  if (!match) return null;

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

async function getCsrfToken(): Promise<{ headerName: string; token: string }> {
  const response = await fetch(buildUrl('/auth/csrf'), {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new ApiError(response.status, 'Could not obtain CSRF token');
  }

  const csrfResponse = await response.json() as { headerName: string };
  const rawToken = readCookie('XSRF-TOKEN');

  if (!rawToken) {
    throw new ApiError(response.status, 'Could not read CSRF cookie');
  }

  return {
    headerName: csrfResponse.headerName,
    token: rawToken,
  };
}

async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { json, query, headers, ...rest } = options;
  const url = buildUrl(path);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'application/json');

  if (json !== undefined) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
    const csrf = await getCsrfToken();
    requestHeaders.set(csrf.headerName, csrf.token);
  }

  const response = await fetch(url, {
    ...rest,
    method,
    credentials: 'include',
    headers: requestHeaders,
    body: json !== undefined ? JSON.stringify(json) : undefined,
    signal: rest.signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });

  const responseText = await response.text();
  const data: unknown = responseText ? safeJson(responseText) : undefined;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      `${method} ${path} failed with ${response.status}`,
      data,
    );
  }

  return data as T;
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>('GET', path, options),

  post: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, { ...options, json }),

  put: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, { ...options, json }),

  patch: <T>(path: string, json?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, { ...options, json }),
};