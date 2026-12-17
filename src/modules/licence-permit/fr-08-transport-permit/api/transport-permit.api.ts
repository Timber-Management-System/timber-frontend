import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday, diffDays } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { isEditable } from '../components/status';
import type {
  ParentFellingPermitOption,
  TraceableQrLog,
  TransportFormOptions,
  TransportPermit,
  TransportPermitDecision,
  TransportPermitInput,
} from '../types/transport-permit.types';

const ENDPOINT = '/licence-permit/transport-permits';
const MOCK_KEY = 'fr08-transport-permits-v4';

export interface SaveOptions {
  draft: boolean;
}

/** Quota figures match the FR-05 permits and FR-06 quota tracking sample data. */
export const PARENT_FELLING_PERMITS: ParentFellingPermitOption[] = [
  {
    value: 'FP-2026-001',
    label: 'FP-2026-001 · Ratnapura South (Teak · 84.5 m³ quota left)',
    siteName: 'Ratnapura South Lot A',
    species: 'Teak',
    totalQuotaM3: 120.0,
    remainingQuotaM3: 84.5,
  },
  {
    value: 'FP-2026-002',
    label: 'FP-2026-002 · Kalutara Ridge (Mahogany · 52.0 m³ quota left)',
    siteName: 'Kalutara Ridge Block 2',
    species: 'Mahogany',
    totalQuotaM3: 90.0,
    remainingQuotaM3: 52.0,
  },
  {
    value: 'FP-2026-003',
    label: 'FP-2026-003 · Kegalle Block B (Hora · 38.2 m³ quota left)',
    siteName: 'Kegalle Block B',
    species: 'Hora',
    totalQuotaM3: 65.0,
    remainingQuotaM3: 38.2,
  },
  {
    value: 'FP-2026-004',
    label: 'FP-2026-004 · Matara Lowland (Nadun · 85.0 m³ quota left)',
    siteName: 'Matara Lowland Reserve',
    species: 'Nadun',
    totalQuotaM3: 85.0,
    remainingQuotaM3: 85.0,
  },
];

export const AVAILABLE_QR_LOGS: TraceableQrLog[] = [
  { logId: 'LOG-1077', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 4.2, diameterCm: 48, volumeM3: 2.4 },
  { logId: 'LOG-1078', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 4.5, diameterCm: 52, volumeM3: 2.8 },
  { logId: 'LOG-1079', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 4.0, diameterCm: 46, volumeM3: 2.1 },
  { logId: 'LOG-1080', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 4.8, diameterCm: 55, volumeM3: 3.3 },
  { logId: 'LOG-1081', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 4.6, diameterCm: 50, volumeM3: 2.6 },
  { logId: 'LOG-1082', parentPermitId: 'FP-2026-001', species: 'Teak', lengthM: 3.9, diameterCm: 44, volumeM3: 1.9 },
  {
    logId: 'LOG-1083',
    parentPermitId: 'FP-2026-002',
    species: 'Mahogany',
    lengthM: 5.0,
    diameterCm: 56,
    volumeM3: 3.6,
  },
  {
    logId: 'LOG-1084',
    parentPermitId: 'FP-2026-002',
    species: 'Mahogany',
    lengthM: 4.8,
    diameterCm: 54,
    volumeM3: 3.2,
  },
  {
    logId: 'LOG-1085',
    parentPermitId: 'FP-2026-002',
    species: 'Mahogany',
    lengthM: 4.4,
    diameterCm: 50,
    volumeM3: 2.7,
  },
  {
    logId: 'LOG-1086',
    parentPermitId: 'FP-2026-002',
    species: 'Mahogany',
    lengthM: 5.2,
    diameterCm: 58,
    volumeM3: 4.1,
  },
  { logId: 'LOG-1087', parentPermitId: 'FP-2026-003', species: 'Hora', lengthM: 4.3, diameterCm: 49, volumeM3: 2.5 },
  { logId: 'LOG-1088', parentPermitId: 'FP-2026-003', species: 'Hora', lengthM: 4.6, diameterCm: 51, volumeM3: 2.9 },
  { logId: 'LOG-1089', parentPermitId: 'FP-2026-003', species: 'Hora', lengthM: 4.1, diameterCm: 47, volumeM3: 2.2 },
  { logId: 'LOG-1090', parentPermitId: 'FP-2026-004', species: 'Nadun', lengthM: 4.7, diameterCm: 53, volumeM3: 3.1 },
  { logId: 'LOG-1091', parentPermitId: 'FP-2026-004', species: 'Nadun', lengthM: 4.5, diameterCm: 50, volumeM3: 2.8 },
  { logId: 'LOG-1092', parentPermitId: 'FP-2026-004', species: 'Nadun', lengthM: 4.9, diameterCm: 55, volumeM3: 3.5 },
];

/** Audit times are stored as ISO date-times and formatted on screen in the user's date format. */
function formatTimestamp(now = new Date()): string {
  return now.toISOString();
}

/** Hours until the end of the expiry day in Sri Lanka time (0 once it has passed). */
function computeHoursUntilExpiry(expiryDate: string, now = new Date()): number {
  const target = new Date(`${expiryDate}T23:59:59+05:30`);
  return Math.max(0, Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60)));
}

/**
 * BR-06: a permit past its expiry date can no longer be used. The server does this; the mock
 * works it out when the list is read, so the sample data stays current on any day.
 */
function withLiveStatus(p: TransportPermit, today = companyToday()): TransportPermit {
  const expiresInHours = computeHoursUntilExpiry(p.expiryDate);
  const lapsed = today > p.expiryDate && (p.status === 'ACTIVE' || p.status === 'PENDING' || p.status === 'IN_TRANSIT');
  return { ...p, expiresInHours, status: lapsed ? 'EXPIRED' : p.status };
}

/** The sample data was written for 29 Nov 2026; move every date so it is as old relative to today. */
const SEED_ANCHOR = '2026-11-29';
function shiftSeed(rows: TransportPermit[]): TransportPermit[] {
  const shift = diffDays(SEED_ANCHOR, companyToday());
  const day = (iso: string) => addDays(iso.slice(0, 10), shift) + iso.slice(10);
  return rows.map((p) => ({
    ...p,
    issuedDate: day(p.issuedDate),
    expiryDate: day(p.expiryDate),
    updatedAt: day(p.updatedAt),
    auditTrail: p.auditTrail.map((a) => ({ ...a, timestamp: day(a.timestamp) })),
  }));
}

function seed(): TransportPermit[] {
  return shiftSeed([
    {
      id: 'tp-1',
      permitId: 'TP-2026-014',
      scope: 'PER_TRIP',
      tripOrConsignmentRef: 'TRP-088',
      deliveryNoteRef: 'DN-2026-088',
      parentFellingPermit: 'FP-2026-001',
      vehicleAndRoute: 'WP LK-4821 (Ratnapura → Mill)',
      driverName: 'K. Bandara',
      volumeM3: 12.4,
      qrLogCount: 10,
      traceableLogsSummary: 'LOG-1041 to LOG-1050 (10 QR-tagged Teak logs, Smalian under-bark)',
      scheduledTripsCount: 1,
      completedTripsCount: 0,
      documentName: 'TP-2026-014_signed.pdf',
      issuedDate: '2026-11-12',
      expiryDate: '2026-12-05',
      expiresInHours: 144,
      status: 'ACTIVE',
      decisionReason: 'Quota verified against FP-2026-001',
      auditTrail: [
        {
          id: 'aud-1',
          timestamp: '2026-11-12T09:15:00+05:30',
          actor: 'Nimal Perera',
          action: 'issued Per Trip permit against FP-2026-001.',
        },
      ],
      updatedAt: '2026-11-12T09:15:00Z',
    },
    {
      id: 'tp-2',
      permitId: 'TP-2026-015',
      scope: 'PER_CONSIGNMENT',
      tripOrConsignmentRef: 'CNS-014',
      deliveryNoteRef: 'DN-2026-089',
      parentFellingPermit: 'FP-2026-002',
      vehicleAndRoute: 'WP LD-2210 (Kalutara → Main Sawmill)',
      driverName: 'M. Jayasinghe',
      volumeM3: 32.2,
      qrLogCount: 26,
      traceableLogsSummary: 'LOG-1051 to LOG-1076 (26 QR-tagged Mahogany logs, Smalian under-bark)',
      scheduledTripsCount: 3,
      completedTripsCount: 2,
      documentName: 'CNS-014_batch_permit.pdf',
      issuedDate: '2026-11-15',
      expiryDate: '2026-12-10',
      expiresInHours: 240,
      status: 'ACTIVE',
      decisionReason: 'Batch consignment approved for 3 scheduled trips',
      auditTrail: [
        {
          id: 'aud-2',
          timestamp: '2026-11-15T10:40:00+05:30',
          actor: 'Nimal Perera',
          action: 'issued Per Consignment (Batch · 3 scheduled trips) permit against FP-2026-002.',
        },
        {
          id: 'aud-2b',
          timestamp: '2026-11-22T16:10:00+05:30',
          actor: 'Saman Kumara',
          action: 'completed 2 of 3 scheduled batch trips under CNS-014.',
        },
      ],
      updatedAt: '2026-11-22T16:10:00Z',
    },
    {
      id: 'tp-3',
      permitId: 'TP-2026-013',
      scope: 'PER_TRIP',
      tripOrConsignmentRef: 'TRP-085',
      deliveryNoteRef: 'DN-2026-085',
      parentFellingPermit: 'FP-2026-001',
      vehicleAndRoute: 'WP LG-9012 (Ratnapura → Mill)',
      driverName: 'D. Gunasekara',
      volumeM3: 16.4,
      qrLogCount: 14,
      traceableLogsSummary: 'LOG-1027 to LOG-1040 (14 QR-tagged Teak logs, Smalian under-bark)',
      scheduledTripsCount: 1,
      completedTripsCount: 0,
      documentName: 'TP-2026-013_permit.pdf',
      issuedDate: '2026-11-10',
      expiryDate: '2026-11-30',
      expiresInHours: 28,
      status: 'IN_TRANSIT',
      auditTrail: [
        {
          id: 'aud-3',
          timestamp: '2026-11-10T08:20:00+05:30',
          actor: 'Nimal Perera',
          action: 'issued Per Trip permit against FP-2026-001.',
        },
        {
          id: 'aud-3b',
          timestamp: '2026-11-28T14:00:00+05:30',
          actor: 'Expiry monitor (FR-07)',
          action: '48h threshold notification triggered (Expiring within 48 hours).',
        },
      ],
      updatedAt: '2026-11-28T14:00:00Z',
    },
    {
      id: 'tp-4',
      permitId: 'TP-2026-009',
      scope: 'PER_TRIP',
      tripOrConsignmentRef: 'TRP-074',
      deliveryNoteRef: 'DN-2026-074',
      parentFellingPermit: 'FP-2026-003',
      vehicleAndRoute: 'SP LA-3349 (Kegalle → Yard B)',
      driverName: 'S. Herath',
      volumeM3: 11.8,
      qrLogCount: 9,
      traceableLogsSummary: 'LOG-0981 to LOG-0989 (9 QR-tagged Hora logs, Smalian under-bark)',
      scheduledTripsCount: 1,
      completedTripsCount: 0,
      documentName: 'TP-2026-009_permit.pdf',
      issuedDate: '2026-10-20',
      expiryDate: '2026-11-18',
      expiresInHours: 0,
      status: 'EXPIRED',
      auditTrail: [
        {
          id: 'aud-4',
          timestamp: '2026-10-20T11:05:00+05:30',
          actor: 'Nimal Perera',
          action: 'issued Per Trip permit against FP-2026-003.',
        },
        {
          id: 'aud-4b',
          timestamp: '2026-11-18T23:59:00+05:30',
          actor: 'BR-06 Auto-Lock',
          action: 'Permit expired - dispatch & trip start automatically blocked.',
        },
      ],
      updatedAt: '2026-11-18T23:59:00Z',
    },
    {
      id: 'tp-5',
      permitId: 'TP-2026-011',
      scope: 'PER_CONSIGNMENT',
      tripOrConsignmentRef: 'CNS-011',
      deliveryNoteRef: 'DN-2026-081',
      parentFellingPermit: 'FP-2026-004',
      vehicleAndRoute: 'WP LD-5518 (Matara → Main Sawmill)',
      driverName: 'P. Wickramasinghe',
      volumeM3: 18.5,
      qrLogCount: 15,
      traceableLogsSummary: 'LOG-0990 to LOG-1004 (15 QR-tagged Nadun logs, Smalian under-bark)',
      scheduledTripsCount: 4,
      completedTripsCount: 1,
      documentName: 'TP-2026-011_batch.pdf',
      issuedDate: '2026-11-05',
      expiryDate: '2026-12-08',
      expiresInHours: 192,
      status: 'ACTIVE',
      auditTrail: [
        {
          id: 'aud-5',
          timestamp: '2026-11-05T15:30:00+05:30',
          actor: 'Nimal Perera',
          action: 'issued Per Consignment (Batch · 4 scheduled trips) permit against FP-2026-004.',
        },
      ],
      updatedAt: '2026-11-05T15:30:00Z',
    },
    {
      id: 'tp-6',
      permitId: 'TP-2026-012',
      scope: 'PER_TRIP',
      tripOrConsignmentRef: 'TRP-081',
      deliveryNoteRef: 'DN-2026-082',
      parentFellingPermit: 'FP-2026-002',
      vehicleAndRoute: 'WP LK-7740 (Kalutara → Yard A)',
      driverName: 'T. Liyanage',
      volumeM3: 14.0,
      qrLogCount: 11,
      traceableLogsSummary: 'LOG-1005 to LOG-1015 (11 QR-tagged Mahogany logs, Smalian under-bark)',
      scheduledTripsCount: 1,
      completedTripsCount: 0,
      documentName: 'TP-2026-012_permit.pdf',
      issuedDate: '2026-11-08',
      expiryDate: '2026-12-04',
      expiresInHours: 120,
      status: 'PENDING',
      auditTrail: [
        {
          id: 'aud-6',
          timestamp: '2026-11-08T09:45:00+05:30',
          actor: 'Nimal Perera',
          action: 'submitted Per Trip permit against FP-2026-002 for review.',
        },
      ],
      updatedAt: '2026-11-08T09:45:00Z',
    },
  ]);
}

const readPermits = () => readMock(MOCK_KEY, seed);

export async function listTransportPermits(): Promise<TransportPermit[]> {
  if (!USE_MOCK_API) return api.list<TransportPermit>(ENDPOINT);
  await mockDelay(200);
  const today = companyToday();
  return readPermits().map((p) => withLiveStatus(p, today));
}

/** Parent felling permits and available logs for the record dialog. */
export async function getTransportFormOptions(): Promise<TransportFormOptions> {
  if (!USE_MOCK_API) return api.get<TransportFormOptions>(`${ENDPOINT}/form-options`);
  await mockDelay(100);
  return { parentPermits: PARENT_FELLING_PERMITS, logs: AVAILABLE_QR_LOGS };
}

/** The error code of a failed call, from the mock or the backend. */
export function transportErrorCode(error: unknown): string | undefined {
  return error instanceof MockApiError || error instanceof ApiError ? error.code : undefined;
}

export async function createTransportPermit(
  input: TransportPermitInput,
  options: SaveOptions = { draft: false },
  actorName = 'Nimal Perera',
): Promise<TransportPermit> {
  if (!USE_MOCK_API) {
    return api.post<TransportPermit>(ENDPOINT, { ...input, draft: options.draft });
  }
  await mockDelay(250);
  const items = readPermits();

  if (items.some((p) => p.permitId.toLowerCase() === input.permitId.toLowerCase())) {
    throw new MockApiError('PERMIT_ID_EXISTS', 409);
  }

  const parentOption = PARENT_FELLING_PERMITS.find((f) => f.value === input.parentFellingPermit);
  const species = parentOption?.species ?? 'Teak';

  let qrLogCount: number;
  let traceableLogsSummary: string;

  if (input.selectedLogIds && input.selectedLogIds.length > 0) {
    qrLogCount = input.selectedLogIds.length;
    const firstLog = input.selectedLogIds[0];
    const lastLog = input.selectedLogIds[input.selectedLogIds.length - 1];
    const rangeLabel = qrLogCount === 1 ? firstLog : `${firstLog} to ${lastLog}`;
    traceableLogsSummary = `${rangeLabel} (${qrLogCount} QR-tagged ${species} logs, Smalian under-bark)`;
  } else {
    qrLogCount = Math.max(1, Math.round((input.volumeM3 || 1.24) / 1.24));
    const startLog = 1077 + items.length * 10;
    const endLog = startLog + qrLogCount - 1;
    traceableLogsSummary = `LOG-${startLog} to LOG-${endLog} (${qrLogCount} QR-tagged ${species} logs, Smalian under-bark)`;
  }

  const now = new Date();
  const formattedTimestamp = formatTimestamp(now);
  const scopeLabel = input.scope === 'PER_TRIP' ? 'Per Trip' : 'Per Consignment';
  const status = options.draft ? 'DRAFT' : input.issueImmediately ? 'ACTIVE' : 'PENDING';
  const expiresInHours = computeHoursUntilExpiry(input.expiryDate);

  const newPermit: TransportPermit = {
    id: `tp-${Date.now()}`,
    permitId: input.permitId,
    scope: input.scope,
    tripOrConsignmentRef: input.tripOrConsignmentRef,
    deliveryNoteRef: input.deliveryNoteRef,
    parentFellingPermit: input.parentFellingPermit,
    vehicleAndRoute: input.vehicleAndRoute,
    driverName: input.driverName,
    volumeM3: input.volumeM3,
    qrLogCount,
    selectedLogIds: input.selectedLogIds,
    traceableLogsSummary,
    scheduledTripsCount: input.scope === 'PER_CONSIGNMENT' ? (input.scheduledTripsCount ?? 3) : 1,
    completedTripsCount: 0,
    documentName: input.documentName,
    issuedDate: now.toISOString().slice(0, 10),
    expiryDate: input.expiryDate,
    expiresInHours,
    status,
    decisionReason: status === 'ACTIVE' ? `Quota verified against ${input.parentFellingPermit}` : undefined,
    auditTrail: [
      {
        id: `aud-${Date.now()}`,
        timestamp: formattedTimestamp,
        actor: actorName,
        action: options.draft
          ? `saved ${scopeLabel} permit draft against ${input.parentFellingPermit}.`
          : status === 'ACTIVE'
            ? `issued ${scopeLabel} permit against ${input.parentFellingPermit} (Delivery Note ${input.deliveryNoteRef}).`
            : `submitted ${scopeLabel} permit against ${input.parentFellingPermit} for approval.`,
      },
    ],
    updatedAt: now.toISOString(),
  };

  writeMock(MOCK_KEY, [newPermit, ...items]);
  return newPermit;
}

export async function updateTransportPermit(
  id: string,
  input: TransportPermitInput,
  options: SaveOptions = { draft: false },
  actorName = 'Nimal Perera',
): Promise<TransportPermit> {
  if (!USE_MOCK_API) {
    return api.put<TransportPermit>(`${ENDPOINT}/${id}`, { ...input, draft: options.draft });
  }
  await mockDelay(250);
  const items = readPermits();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (!isEditable(current.status) || (options.draft && current.status !== 'DRAFT')) {
    throw new MockApiError('NOT_EDITABLE', 409);
  }

  const now = new Date();
  const parentOption = PARENT_FELLING_PERMITS.find((f) => f.value === input.parentFellingPermit);
  const species = parentOption?.species ?? 'Teak';

  let qrLogCount = current.qrLogCount;
  let traceableLogsSummary = current.traceableLogsSummary;

  if (input.selectedLogIds && input.selectedLogIds.length > 0) {
    qrLogCount = input.selectedLogIds.length;
    const firstLog = input.selectedLogIds[0];
    const lastLog = input.selectedLogIds[input.selectedLogIds.length - 1];
    const rangeLabel = qrLogCount === 1 ? firstLog : `${firstLog} to ${lastLog}`;
    traceableLogsSummary = `${rangeLabel} (${qrLogCount} QR-tagged ${species} logs, Smalian under-bark)`;
  } else {
    qrLogCount = Math.max(1, Math.round((input.volumeM3 || 1.24) / 1.24));
  }

  const nextStatus = options.draft ? 'DRAFT' : input.issueImmediately ? 'ACTIVE' : 'PENDING';
  const expiresInHours = computeHoursUntilExpiry(input.expiryDate);

  const updated: TransportPermit = {
    ...current,
    ...input,
    qrLogCount,
    traceableLogsSummary,
    expiresInHours,
    status: nextStatus,
    auditTrail: [
      ...current.auditTrail,
      {
        id: `aud-${Date.now()}`,
        timestamp: formatTimestamp(now),
        actor: actorName,
        action: options.draft
          ? 'updated draft transport permit details.'
          : nextStatus === 'ACTIVE'
            ? 'updated and activated transport permit.'
            : 'updated and submitted transport permit for approval.',
      },
    ],
    updatedAt: now.toISOString(),
  };

  writeMock(
    MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}

export async function decideTransportPermit(
  id: string,
  decision: TransportPermitDecision,
  reason: string,
  actorName = 'Nimal Perera',
): Promise<TransportPermit> {
  if (!USE_MOCK_API) {
    const action = decision === 'ACTIVE' ? 'approve' : 'reject';
    return api.post<TransportPermit>(`${ENDPOINT}/${id}/${action}`, { reason });
  }
  await mockDelay(250);
  const items = readPermits();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);

  const now = new Date();
  const actionLabel =
    decision === 'ACTIVE'
      ? `approved and activated permit${reason ? ` (${reason})` : ''}.`
      : `rejected permit: ${reason}`;

  const updated: TransportPermit = {
    ...current,
    status: decision,
    decisionReason: reason || undefined,
    auditTrail: [
      ...current.auditTrail,
      {
        id: `aud-${Date.now()}`,
        timestamp: formatTimestamp(now),
        actor: actorName,
        action: actionLabel,
        reason: reason || undefined,
      },
    ],
    updatedAt: now.toISOString(),
  };

  writeMock(
    MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}

export async function dispatchTransportPermitTrip(id: string, actorName = 'Saman Kumara'): Promise<TransportPermit> {
  if (!USE_MOCK_API) {
    return api.post<TransportPermit>(`${ENDPOINT}/${id}/dispatch`);
  }
  await mockDelay(200);
  const items = readPermits();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);

  const now = new Date();
  const totalTrips = current.scheduledTripsCount ?? 1;
  const nextCompleted = Math.min(totalTrips, (current.completedTripsCount ?? 0) + 1);

  const actionText =
    current.scope === 'PER_CONSIGNMENT'
      ? `dispatched batch trip ${nextCompleted} of ${totalTrips} under ${current.tripOrConsignmentRef} (Delivery Note ${current.deliveryNoteRef}).`
      : `dispatched vehicle ${current.vehicleAndRoute} into transit (Delivery Note ${current.deliveryNoteRef}).`;

  const updated: TransportPermit = {
    ...current,
    status: 'IN_TRANSIT',
    completedTripsCount: nextCompleted,
    auditTrail: [
      ...current.auditTrail,
      {
        id: `aud-${Date.now()}`,
        timestamp: formatTimestamp(now),
        actor: actorName,
        action: actionText,
      },
    ],
    updatedAt: now.toISOString(),
  };

  writeMock(
    MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}

export async function logTransportPermitAdjustment(
  id: string,
  adjustmentReason: string,
  adjustedVolumeM3?: number,
  actorName = 'Nimal Perera',
): Promise<TransportPermit> {
  if (!USE_MOCK_API) {
    return api.post<TransportPermit>(`${ENDPOINT}/${id}/adjustments`, {
      reason: adjustmentReason,
      volumeM3: adjustedVolumeM3,
    });
  }
  await mockDelay(250);
  const items = readPermits();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);

  const now = new Date();
  const nextVolume =
    adjustedVolumeM3 !== undefined && Number.isFinite(adjustedVolumeM3) && adjustedVolumeM3 > 0
      ? adjustedVolumeM3
      : current.volumeM3;

  const volumeDiffText =
    nextVolume !== current.volumeM3
      ? ` (Volume adjusted from ${current.volumeM3.toFixed(1)} m³ to ${nextVolume.toFixed(1)} m³)`
      : '';

  const entry = {
    id: `aud-${Date.now()}`,
    timestamp: formatTimestamp(now),
    actor: actorName,
    action: `logged BR-09 adjustment${volumeDiffText}: ${adjustmentReason}`,
    reason: adjustmentReason,
  };

  const updated: TransportPermit = {
    ...current,
    volumeM3: nextVolume,
    auditTrail: [...current.auditTrail, entry],
    updatedAt: now.toISOString(),
  };

  writeMock(
    MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}
