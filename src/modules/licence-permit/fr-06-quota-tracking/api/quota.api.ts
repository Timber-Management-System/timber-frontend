import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  FellingEntry,
  FellingEntryInput,
  QuotaApiFailure,
  QuotaErrorCode,
  QuotaPermit,
  RecordFellingResult,
} from '../types/quota.types';
import { recordFellingEntry, type QuotaServerState } from '../utils/quota-server';

/** Backend FR-06 endpoints (timber-backend licence/fr06_quota_tracking). Lists are paged; api.list reads every page. */
const ENDPOINT = {
  permits: '/licence-permit/quota/permits',
  entries: (permitId: string) => `/licence-permit/quota/permits/${encodeURIComponent(permitId)}/felling-entries`,
  record: '/licence-permit/quota/felling-entries',
};

/** Thrown by this module's functions so the UI never has to read raw HTTP errors. */
export class QuotaApiError extends Error {
  constructor(public readonly failure: QuotaApiFailure) {
    super(failure.message);
    this.name = 'QuotaApiError';
  }
}

const CODES: QuotaErrorCode[] = [
  'QUOTA_EXCEEDED',
  'QUOTA_EXHAUSTED',
  'QUOTA_CHANGED',
  'PERMIT_NOT_ACTIVE',
  'DOCUMENT_EXPIRED',
  'INVALID_INPUT',
];

/**
 * Turns an ApiError body { code, message, details: { availableM3?, requestedM3? } } into a failure.
 * The figures are also read from the top level, the shape the first proposal used.
 */
function toFailure(error: unknown): QuotaApiFailure {
  if (error instanceof QuotaApiError) return error.failure;
  if (error instanceof ApiError) {
    const body = (error.body ?? {}) as Partial<QuotaApiFailure> & { details?: Partial<QuotaApiFailure> };
    const figures = { ...body, ...(body.details ?? {}) };
    const code = CODES.includes(body.code as QuotaErrorCode) ? (body.code as QuotaErrorCode) : 'UNKNOWN';
    return {
      code,
      message: typeof body.message === 'string' ? body.message : 'The server could not process this request.',
      availableM3: typeof figures.availableM3 === 'number' ? figures.availableM3 : undefined,
      requestedM3: typeof figures.requestedM3 === 'number' ? figures.requestedM3 : undefined,
    };
  }
  return { code: 'UNKNOWN', message: 'Could not reach the server. Check your connection and try again.' };
}

export function describeQuotaError(error: unknown): QuotaApiFailure {
  return toFailure(error);
}

// ---------------------------------------------------------------------------------------------
// Mock data (only used while NEXT_PUBLIC_USE_MOCK_API=true). Ids match the FR-08 sample permits.
// ---------------------------------------------------------------------------------------------
// v2: dates match FR-05 permits, and every used m³ is backed by felling entries.
const MOCK_KEY = 'fr06-quota-v3';

function seed(): QuotaServerState {
  const today = companyToday();
  const year = Number(today.slice(0, 4));
  const permits: QuotaPermit[] = [
    {
      id: 'FP-2026-001',
      reference: 'FP-2026-001',
      siteName: 'Ratnapura South Lot A',
      species: ['Teak'],
      allocatedM3: 120,
      usedM3: 35.5,
      status: 'ACTIVE',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      version: 1,
    },
    {
      id: 'FP-2026-002',
      reference: 'FP-2026-002',
      siteName: 'Kalutara Ridge Block 2',
      species: ['Mahogany'],
      allocatedM3: 90,
      usedM3: 38,
      status: 'ACTIVE',
      validFrom: `${year}-01-01`,
      validUntil: addDays(companyToday(), 21),
      version: 1,
    },
    {
      id: 'FP-2026-003',
      reference: 'FP-2026-003',
      siteName: 'Kegalle Block B',
      species: ['Hora', 'Teak'],
      allocatedM3: 65,
      usedM3: 26.8,
      status: 'ACTIVE',
      validFrom: `${year}-01-01`,
      validUntil: `${year + 1}-03-31`,
      version: 1,
    },
    {
      id: 'FP-2026-004',
      reference: 'FP-2026-004',
      siteName: 'Matara Lowland Reserve',
      species: ['Nadun'],
      allocatedM3: 85,
      usedM3: 0,
      status: 'ACTIVE',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      version: 1,
    },
    {
      id: 'FP-2026-005',
      reference: 'FP-2026-005',
      siteName: 'Galle Forest Fringe',
      species: ['Mahogany'],
      allocatedM3: 40,
      usedM3: 40,
      status: 'ACTIVE',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      version: 1,
    },
    {
      id: 'FP-2025-019',
      reference: 'FP-2025-019',
      siteName: 'Badulla Hill Lot C',
      species: ['Teak'],
      allocatedM3: 55,
      usedM3: 22,
      status: 'EXPIRED',
      validFrom: `${year - 1}-01-01`,
      validUntil: `${year - 1}-12-31`,
      version: 1,
    },
  ];
  const mk = (
    n: number,
    permitId: string,
    date: string,
    species: string,
    logs: number,
    volume: number,
    used: number,
    alloc: number,
  ): FellingEntry => {
    const permit = permits.find((p) => p.id === permitId)!;
    return {
      id: `seed-${n}`,
      reference: `FEL-${year}-${String(n).padStart(4, '0')}`,
      permitId,
      fellingDate: date,
      siteName: permit.siteName,
      species,
      logCount: logs,
      volumeM3: volume,
      remainingAfterM3: Math.round((alloc - used) * 1000) / 1000,
      status: 'APPROVED',
      recordedBy: 'Kasun Silva',
      recordedAt: `${date}T09:30:00+05:30`,
    };
  };
  const blockedEntry = (e: FellingEntry, code: 'QUOTA_EXCEEDED' | 'QUOTA_EXHAUSTED', left: number): FellingEntry => ({
    ...e,
    status: 'BLOCKED',
    remainingAfterM3: left,
    blockedCode: code,
    blockedReason:
      code === 'QUOTA_EXHAUSTED'
        ? 'This permit has no quota left.'
        : `Exceeds available quota by ${Math.round((e.volumeM3 - left) * 1000) / 1000} m³. Felling record cannot be submitted.`,
  });
  const entries: FellingEntry[] = [
    mk(4, 'FP-2026-001', `${year}-03-18`, 'Teak', 6, 8.4, 35.5, 120),
    mk(3, 'FP-2026-001', `${year}-03-11`, 'Teak', 9, 12.6, 27.1, 120),
    mk(2, 'FP-2026-001', `${year}-02-24`, 'Teak', 8, 10.1, 14.5, 120),
    mk(1, 'FP-2026-001', `${year}-02-10`, 'Teak', 4, 4.4, 4.4, 120),
    mk(8, 'FP-2026-005', `${year}-04-02`, 'Mahogany', 15, 40, 40, 40),
    mk(7, 'FP-2026-003', `${year}-03-29`, 'Hora', 10, 26.8, 26.8, 65),
    mk(10, 'FP-2026-002', `${year}-05-14`, 'Mahogany', 11, 20, 38, 90),
    mk(9, 'FP-2026-002', `${year}-04-22`, 'Mahogany', 9, 18, 18, 90),
    { ...mk(6, 'FP-2025-019', `${year - 1}-09-12`, 'Teak', 14, 22, 22, 55), reference: `FEL-${year - 1}-0006` },
    // BR-01 blocked attempts (the server keeps them so compliance can see who tried what).
    blockedEntry(mk(12, 'FP-2026-005', addDays(today, -2), 'Mahogany', 3, 4.2, 40, 40), 'QUOTA_EXHAUSTED', 0),
    blockedEntry(mk(11, 'FP-2026-002', addDays(today, -6), 'Mahogany', 30, 60, 38, 90), 'QUOTA_EXCEEDED', 52),
  ];
  return { permits, entries, processed: {} };
}

const load = (): QuotaServerState => readMock<QuotaServerState>(MOCK_KEY, seed);
const save = (state: QuotaServerState): void => writeMock(MOCK_KEY, state);

// ---------------------------------------------------------------------------------------------

export async function listQuotaPermits(): Promise<QuotaPermit[]> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load().permits;
  }
  return api.list<QuotaPermit>(ENDPOINT.permits);
}

/** Every blocked felling attempt on any permit, newest first (BR-01 / BR-06 register). */
export async function listBlockedFellingAttempts(): Promise<FellingEntry[]> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load()
      .entries.filter((e) => e.status === 'BLOCKED')
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
  }
  return api.list<FellingEntry>(ENDPOINT.record, { status: 'BLOCKED' });
}

export async function listFellingEntries(permitId: string): Promise<FellingEntry[]> {
  if (USE_MOCK_API) {
    await mockDelay();
    return load().entries.filter((e) => e.permitId === permitId);
  }
  return api.list<FellingEntry>(ENDPOINT.entries(permitId));
}

/**
 * Saves a felling entry. The SERVER decides whether the quota allows it; this function never
 * pre-approves anything. Rejects with a QuotaApiError carrying the server's figures.
 */
export async function recordFelling(input: FellingEntryInput, officerName: string): Promise<RecordFellingResult> {
  if (USE_MOCK_API) {
    await mockDelay(500);
    const outcome = recordFellingEntry(load(), input, { officer: officerName, now: new Date(), today: companyToday() });
    save(outcome.state);
    if (!outcome.ok) throw new QuotaApiError(outcome.error);
    return outcome.result;
  }
  try {
    const { idempotencyKey, ...body } = input;
    return await api.post<RecordFellingResult>(ENDPOINT.record, body, { idempotencyKey });
  } catch (error) {
    throw new QuotaApiError(toFailure(error));
  }
}
