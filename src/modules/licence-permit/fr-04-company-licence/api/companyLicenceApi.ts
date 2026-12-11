/**
 * FR-04 company licences.
 *
 * PROPOSED endpoints (no backend contract yet, see docs/api/): change them here only.
 *   GET  /licence-permit/licences
 *   POST /licence-permit/licences                      { …form }
 *   PUT  /licence-permit/licences/{id}                 { …form, reason }   (BR-09 correction)
 *   POST /licence-permit/licences/{id}/renew           { issueDate, expiryDate, reason }
 *   POST /licence-permit/licences/{id}/documents       multipart file
 * There is no delete (BR-09). While NEXT_PUBLIC_USE_MOCK_API=true the data lives in this browser.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday, diffDays } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  CompanyLicence,
  CompanyLicenceFormData,
  LicenceChange,
  LicenceStatus,
  LicenceType,
} from '../types/companyLicence';

const ENDPOINT = {
  list: '/licence-permit/licences',
  one: (id: string) => `/licence-permit/licences/${encodeURIComponent(id)}`,
  renew: (id: string) => `/licence-permit/licences/${encodeURIComponent(id)}/renew`,
  documents: (id: string) => `/licence-permit/licences/${encodeURIComponent(id)}/documents`,
};

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
/** A licence is "expiring soon" inside this many days (same window as FR-07's first alert). */
export const EXPIRING_SOON_DAYS = 30;

export function getLicenceStatus(expiryDate: string, today = companyToday()): LicenceStatus {
  const days = diffDays(today, expiryDate);
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'expiring-soon';
  return 'active';
}

type Stored = Omit<CompanyLicence, 'status' | 'daysLeft'>;

function withStatus(licence: Stored): CompanyLicence {
  const today = companyToday();
  return {
    ...licence,
    status: getLicenceStatus(licence.expiryDate, today),
    daysLeft: diffDays(today, licence.expiryDate),
  };
}

// ── Mock data. Numbers match the licences FR-05 permits are issued under and FR-07 alerts on. ──
const MOCK_KEY = 'fr04-licences-v2';

function seed(): Stored[] {
  const today = companyToday();
  const year = Number(today.slice(0, 4));
  const created = (by: string, at: string): LicenceChange[] => [{ at: `${at}T09:00:00+05:30`, by, kind: 'CREATED' }];
  const licence = (
    id: string,
    licenceType: LicenceType,
    issuingAuthority: string,
    issueDate: string,
    expiryDate: string,
    remarks: string,
  ): Stored => ({
    id,
    licenceNumber: id,
    licenceType,
    issuingAuthority,
    issueDate,
    expiryDate,
    remarks,
    documents: [],
    history: created('Nimal Perera', issueDate),
    updatedAt: `${issueDate}T09:00:00+05:30`,
  });
  return [
    licence(
      'LIC-2026-001',
      'TIMBER_DEALER',
      'Forest Department',
      `${year}-01-01`,
      `${year + 1}-06-30`,
      'Annual timber dealer licence',
    ),
    licence(
      'LIC-2026-002',
      'SAWMILL',
      'Forest Department',
      `${year}-01-15`,
      `${year + 1}-03-31`,
      'Main sawmill operation',
    ),
    licence(
      'LIC-2026-003',
      'TRANSPORT',
      'Forest Department',
      `${year}-02-01`,
      `${year + 1}-12-31`,
      'Timber transport (all vehicles)',
    ),
    licence(
      'LIC-2024-007',
      'ENVIRONMENTAL',
      'Central Environmental Authority',
      addDays(today, -718),
      addDays(today, 12),
      'Environmental protection licence for the sawmill. Renewal application sent.',
    ),
    licence('LIC-2026-008', 'TRADE', 'Local Authority', `${year}-01-10`, addDays(today, 26), 'Company trade licence'),
    licence(
      'LIC-2025-004',
      'TIMBER_DEALER',
      'Forest Department',
      `${year - 1}-01-01`,
      `${year - 1}-12-31`,
      'Replaced by LIC-2026-001',
    ),
  ];
}

const load = () => readMock<Stored[]>(MOCK_KEY, seed);
const save = (rows: Stored[]) => writeMock(MOCK_KEY, rows);

function findStored(rows: Stored[], id: string): Stored {
  const found = rows.find((row) => row.id === id);
  if (!found) throw new MockApiError('LICENCE_NOT_FOUND', 404);
  return found;
}

const normalise = (n: string) => n.trim().toUpperCase();

function assertUnique(rows: Stored[], licenceNumber: string, exceptId?: string) {
  if (rows.some((row) => row.id !== exceptId && normalise(row.licenceNumber) === normalise(licenceNumber))) {
    throw new MockApiError('DUPLICATE_LICENCE', 409);
  }
}

// ── API ─────────────────────────────────────────────────────────────────────────────────────────

export async function getCompanyLicences(): Promise<CompanyLicence[]> {
  if (!USE_MOCK_API) return (await api.get<Stored[]>(ENDPOINT.list)).map(withStatus);
  await mockDelay();
  return load().map(withStatus);
}

export async function createCompanyLicence(data: CompanyLicenceFormData, userName: string): Promise<CompanyLicence> {
  if (!USE_MOCK_API) return withStatus(await api.post<Stored>(ENDPOINT.list, data));
  await mockDelay();
  const rows = load();
  assertUnique(rows, data.licenceNumber);
  const now = new Date().toISOString();
  const licence: Stored = {
    id: normalise(data.licenceNumber),
    licenceNumber: normalise(data.licenceNumber),
    licenceType: data.licenceType as LicenceType,
    issuingAuthority: data.issuingAuthority.trim(),
    issueDate: data.issueDate,
    expiryDate: data.expiryDate,
    remarks: data.remarks.trim(),
    documents: [],
    history: [{ at: now, by: userName, kind: 'CREATED' }],
    updatedAt: now,
  };
  save([licence, ...rows]);
  return withStatus(licence);
}

const FIELDS: (keyof CompanyLicenceFormData)[] = [
  'licenceNumber',
  'licenceType',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'remarks',
];

/** BR-09 correction: the old and new values are kept with the reason. */
export async function correctCompanyLicence(
  id: string,
  data: CompanyLicenceFormData,
  reason: string,
  userName: string,
): Promise<CompanyLicence> {
  if (!USE_MOCK_API) return withStatus(await api.put<Stored>(ENDPOINT.one(id), { ...data, reason }));
  await mockDelay();
  const rows = load();
  const old = findStored(rows, id);
  assertUnique(rows, data.licenceNumber, id);
  const next: Stored = {
    ...old,
    licenceNumber: normalise(data.licenceNumber),
    licenceType: data.licenceType as LicenceType,
    issuingAuthority: data.issuingAuthority.trim(),
    issueDate: data.issueDate,
    expiryDate: data.expiryDate,
    remarks: data.remarks.trim(),
  };
  const changes = FIELDS.filter(
    (f) => String(old[f as keyof Stored] ?? '') !== String(next[f as keyof Stored] ?? ''),
  ).map((field) => ({
    field,
    from: String(old[field as keyof Stored] ?? ''),
    to: String(next[field as keyof Stored] ?? ''),
  }));
  if (changes.length === 0) throw new MockApiError('NO_CHANGES', 400);
  const now = new Date().toISOString();
  next.history = [{ at: now, by: userName, kind: 'CORRECTED', reason, changes }, ...old.history];
  next.updatedAt = now;
  save(rows.map((row) => (row.id === id ? next : row)));
  return withStatus(next);
}

/** Renewal: the authority issued the licence again with new dates. */
export async function renewCompanyLicence(
  id: string,
  dates: { issueDate: string; expiryDate: string },
  reason: string,
  userName: string,
): Promise<CompanyLicence> {
  if (!USE_MOCK_API) return withStatus(await api.post<Stored>(ENDPOINT.renew(id), { ...dates, reason }));
  await mockDelay();
  const rows = load();
  const old = findStored(rows, id);
  if (dates.expiryDate <= old.expiryDate) throw new MockApiError('RENEWAL_NOT_LATER', 400);
  const now = new Date().toISOString();
  const next: Stored = {
    ...old,
    ...dates,
    updatedAt: now,
    history: [
      {
        at: now,
        by: userName,
        kind: 'RENEWED',
        reason,
        changes: [
          { field: 'issueDate', from: old.issueDate, to: dates.issueDate },
          { field: 'expiryDate', from: old.expiryDate, to: dates.expiryDate },
        ],
      },
      ...old.history,
    ],
  };
  save(rows.map((row) => (row.id === id ? next : row)));
  return withStatus(next);
}

/** Returns an i18n key when the file can't be uploaded, or null when it is fine. */
export function documentProblem(file: File): string | null {
  if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) return 'licences.error.fileType';
  if (file.size === 0) return 'licences.error.fileEmpty';
  if (file.size > MAX_DOCUMENT_BYTES) return 'licences.error.fileSize';
  return null;
}

export async function uploadLicenceDocument(id: string, file: File, userName: string): Promise<CompanyLicence> {
  if (!USE_MOCK_API) {
    const body = new FormData();
    body.append('file', file);
    return withStatus(await api.upload<Stored>(ENDPOINT.documents(id), body));
  }
  await mockDelay(600);
  const problem = documentProblem(file);
  if (problem) throw new MockApiError('INVALID_FILE', 400);
  const rows = load();
  const old = findStored(rows, id);
  const now = new Date().toISOString();
  const next: Stored = {
    ...old,
    documents: [
      {
        id: `${id}-doc-${old.documents.length + 1}`,
        fileName: file.name,
        sizeBytes: file.size,
        uploadedAt: now,
        uploadedBy: userName,
      },
      ...old.documents,
    ],
    history: [{ at: now, by: userName, kind: 'DOCUMENT', fileName: file.name }, ...old.history],
    updatedAt: now,
  };
  save(rows.map((row) => (row.id === id ? next : row)));
  return withStatus(next);
}

/** i18n key for an API failure. */
export function licenceErrorKey(error: unknown): string {
  const code =
    error instanceof MockApiError
      ? error.code
      : ((error as { body?: { code?: string } } | undefined)?.body?.code ?? '');
  const known: Record<string, string> = {
    DUPLICATE_LICENCE: 'licences.error.duplicate',
    NO_CHANGES: 'licences.error.noChanges',
    RENEWAL_NOT_LATER: 'licences.error.renewalNotLater',
    LICENCE_NOT_FOUND: 'licences.error.notFound',
    INVALID_FILE: 'licences.error.fileType',
  };
  return known[code] ?? 'licences.error.saveFailed';
}
