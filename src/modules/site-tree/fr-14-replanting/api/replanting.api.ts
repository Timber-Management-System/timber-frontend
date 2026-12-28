/**
 * FR-14 · Replanting – backend calls. Lots come from FR-10, teams from FR-15, and the trees felled
 * on each lot from FR-16, so the page can show planted against felled.
 *
 * Backend (site-tree module, FR-14):
 *   GET  /site-tree/replanting               paged list
 *   GET  /site-tree/replanting/form-options  lots, teams, species and supervisors for the form
 *   POST /site-tree/replanting               PUT /site-tree/replanting/{id}  { ...input, reason, version }
 *   POST /site-tree/replanting/{id}/cancel   { reason }
 */
import { listFelledTrees } from '@/modules/felling/fr-16-felled-trees';
import { FELLING_TEAMS, listCoordinators } from '@/modules/felling/fr-15-work-orders';
import { listAllSiteLots, siteLotName } from '@/modules/site-tree/fr-10-site-lot';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { REPLANT_SPECIES, type FieldErrors } from '../schemas/replanting.schema';
import type { ReplantingEvent, ReplantingInput, ReplantingRecord, ReplantingStatus } from '../types/replanting.types';

const ENDPOINT = '/site-tree/replanting';
const MOCK_KEY = 'site-tree.fr14.replanting.v2';

function seed(): ReplantingRecord[] {
  const today = companyToday();
  const year = today.slice(0, 4);
  const team = (id: string) => FELLING_TEAMS.find((x) => x.id === id) ?? FELLING_TEAMS[0];
  const row = (
    n: number,
    daysAgo: number,
    siteLotId: string,
    siteLot: string,
    species: string,
    treeCount: number,
    status: ReplantingStatus,
    teamId: string,
    supervisor: string,
    surviving: number | null = null,
    notes = '',
  ): ReplantingRecord => {
    const plantingDate = addDays(today, -daysAgo);
    const createdAt = `${addDays(plantingDate, daysAgo > 0 ? -7 : -14)}T08:30:00+05:30`;
    return {
      id: String(n),
      recordId: `RP-${year}-${String(n).padStart(3, '0')}`,
      plantingDate,
      siteLotId,
      siteLot,
      species,
      treeCount,
      survivingCount: surviving,
      lastCheckDate: surviving === null ? null : addDays(today, -6),
      teamId,
      teamName: team(teamId).name,
      supervisor,
      notes,
      status,
      createdBy: 'Asela Silva',
      createdAt,
      history: [{ action: 'CREATED', by: 'Asela Silva', at: createdAt, note: '' }],
    };
  };
  return [
    row(1, 120, '7', 'Galle Forest Fringe / Lot 2', 'Mahogany', 60, 'COMPLETED', 'TEAM-C', 'Asela Silva', 51),
    row(2, 75, '1', 'Ratnapura South Lot A / Lot 1', 'Teak', 150, 'COMPLETED', 'TEAM-A', 'Asela Silva', 138),
    row(3, 40, '4', 'Kegalle Block B / Lot 4', 'Hora', 90, 'COMPLETED', 'TEAM-B', 'Kasun Silva', null),
    row(4, 2, '4', 'Kegalle Block B / Lot 4', 'Teak', 80, 'IN_PROGRESS', 'TEAM-B', 'Kasun Silva'),
    row(5, -12, '3', 'Kalutara Ridge Block 2 / Lot 1', 'Mahogany', 70, 'PLANNED', 'TEAM-A', 'Asela Silva'),
    row(
      6,
      -30,
      '2',
      'Ratnapura South Lot A / Lot 2',
      'Kumbuk',
      40,
      'PLANNED',
      'TEAM-C',
      'Kasun Silva',
      null,
      'Along the stream bank.',
    ),
  ];
}

const read = () => readMock<ReplantingRecord[]>(MOCK_KEY, seed);
const write = (items: ReplantingRecord[]) => writeMock(MOCK_KEY, items);

/** What the backend sends: optional text is left out when empty. */
type ReplantingView = Omit<ReplantingRecord, 'notes' | 'teamName' | 'supervisor' | 'history'> & {
  notes?: string;
  teamName?: string;
  supervisor?: string;
  history?: (Omit<ReplantingEvent, 'by' | 'note'> & { by?: string; note?: string })[];
};

function fromView(v: ReplantingView): ReplantingRecord {
  return {
    ...v,
    // The server leaves empty fields out of the reply.
    survivingCount: v.survivingCount ?? null,
    lastCheckDate: v.lastCheckDate ?? null,
    notes: v.notes ?? '',
    teamName: v.teamName ?? '',
    supervisor: v.supervisor ?? '',
    history: (v.history ?? []).map((h) => ({ ...h, by: h.by ?? '', note: h.note ?? '' })),
  };
}

/** Only the fields the backend reads; it fills in lot and team names itself. */
function toBody(input: ReplantingInput, extra: { reason?: string; version?: number } = {}) {
  return {
    plantingDate: input.plantingDate,
    siteLotId: input.siteLotId,
    species: input.species,
    treeCount: input.treeCount,
    survivingCount: input.survivingCount,
    lastCheckDate: input.lastCheckDate,
    teamId: input.teamId,
    supervisor: input.supervisor,
    notes: input.notes,
    status: input.status,
    ...extra,
  };
}

export interface ReplantingFormOptions {
  lots: { id: string; label: string }[];
  teams: { id: string; name: string; leader: string }[];
  species: string[];
  supervisors: string[];
}

/** Drop-downs of the form: lots (closed ones too), active teams, species and supervisors. */
export async function getReplantingFormOptions(): Promise<ReplantingFormOptions> {
  if (!USE_MOCK_API) return api.get<ReplantingFormOptions>(`${ENDPOINT}/form-options`);
  const [lots, supervisors] = await Promise.all([listAllSiteLots(), listCoordinators()]);
  return {
    lots: lots.map((l) => ({ id: l.id, label: siteLotName(l) })),
    teams: FELLING_TEAMS.map(({ id, name, leader }) => ({ id, name, leader })),
    species: [...REPLANT_SPECIES],
    supervisors,
  };
}

const FIELD_CODES: Record<string, { field: keyof FieldErrors; key: string }> = {
  UNKNOWN_LOT: { field: 'siteLotId', key: 'replanting.error.unknownLot' },
  UNKNOWN_SPECIES: { field: 'species', key: 'replanting.error.unknownSpecies' },
  UNKNOWN_TEAM: { field: 'teamId', key: 'replanting.error.unknownTeam' },
  UNKNOWN_SUPERVISOR: { field: 'supervisor', key: 'replanting.error.unknownSupervisor' },
  REASON_REQUIRED: { field: 'reason', key: 'replanting.error.reason' },
};

const FORM_CODES: Record<string, string> = {
  CANCELLED: 'replanting.error.cancelled',
  COMPLETED: 'replanting.error.completed',
  NOT_FOUND: 'replanting.error.notFound',
  VERSION_CONFLICT: 'replanting.error.versionConflict',
};

const FORM_FIELDS: (keyof FieldErrors)[] = [
  'plantingDate',
  'siteLotId',
  'species',
  'treeCount',
  'survivingCount',
  'lastCheckDate',
  'teamId',
  'supervisor',
  'notes',
  'status',
  'reason',
];
const isFormField = (name: unknown): name is keyof FieldErrors =>
  typeof name === 'string' && (FORM_FIELDS as string[]).includes(name);

/**
 * Turns a failed save into field errors and/or a form message (i18n keys). Unknown failures give
 * `replanting.form.saveError`.
 */
export function replantingSaveError(error: unknown): { fields: FieldErrors; message: string | null } {
  const code = error instanceof ApiError ? error.code : error instanceof MockApiError ? error.code : undefined;
  if (!code) return { fields: {}, message: 'replanting.form.saveError' };
  const mapped = FIELD_CODES[code];
  if (mapped) return { fields: { [mapped.field]: mapped.key }, message: null };
  if (FORM_CODES[code]) return { fields: {}, message: FORM_CODES[code] };
  if (error instanceof ApiError) {
    const details = (error.body as { details?: { field?: unknown } } | undefined)?.details;
    const fields: FieldErrors = {};
    if (code === 'INVALID_INPUT' && isFormField(details?.field)) fields[details.field] = 'replanting.error.invalid';
    for (const f of error.fieldErrors) if (isFormField(f.field)) fields[f.field] = 'replanting.error.invalid';
    if (Object.keys(fields).length > 0) return { fields, message: null };
  }
  return { fields: {}, message: 'replanting.form.saveError' };
}

export async function listReplantingRecords(): Promise<ReplantingRecord[]> {
  if (!USE_MOCK_API) return (await api.list<ReplantingView>(ENDPOINT)).map(fromView);
  await mockDelay();
  return read().sort((a, b) => b.plantingDate.localeCompare(a.plantingDate));
}

/** Trees felled (FR-16, not voided) per lot id, to compare with what was planted. */
export async function felledPerLot(): Promise<Record<string, number>> {
  const felled = await listFelledTrees();
  const out: Record<string, number> = {};
  // Rows without a lot (the FR-16 backend record does not carry one yet) are not counted.
  for (const f of felled) if (f.siteLotId && f.status !== 'VOIDED') out[f.siteLotId] = (out[f.siteLotId] ?? 0) + 1;
  return out;
}

export async function createReplantingRecord(input: ReplantingInput, by: string): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) return fromView(await api.post<ReplantingView>(ENDPOINT, toBody(input)));
  await mockDelay();
  const all = read();
  const year = input.plantingDate.slice(0, 4);
  const n = all.filter((r) => r.recordId.startsWith(`RP-${year}-`)).length + 1;
  const now = new Date().toISOString();
  const record: ReplantingRecord = {
    ...input,
    id: String(Math.max(0, ...all.map((r) => Number(r.id) || 0)) + 1),
    recordId: `RP-${year}-${String(n).padStart(3, '0')}`,
    createdBy: by,
    createdAt: now,
    history: [{ action: 'CREATED', by, at: now, note: '' }],
  };
  write([record, ...all]);
  return record;
}

function find(all: ReplantingRecord[], id: string) {
  const record = all.find((r) => r.id === id);
  if (!record) throw new MockApiError('NOT_FOUND', 404);
  if (record.status === 'CANCELLED') throw new MockApiError('CANCELLED', 409);
  return record;
}

export async function updateReplantingRecord(
  id: string,
  input: ReplantingInput,
  reason: string,
  by: string,
  version?: number,
): Promise<ReplantingRecord> {
  if (!USE_MOCK_API)
    return fromView(await api.put<ReplantingView>(`${ENDPOINT}/${id}`, toBody(input, { reason, version })));
  await mockDelay();
  const all = read();
  const record = find(all, id);
  const updated: ReplantingRecord = {
    ...record,
    ...input,
    history: [...record.history, { action: 'UPDATED', by, at: new Date().toISOString(), note: reason.trim() }],
  };
  write(all.map((r) => (r.id === id ? updated : r)));
  return updated;
}

export async function cancelReplantingRecord(id: string, reason: string, by: string): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) return fromView(await api.post<ReplantingView>(`${ENDPOINT}/${id}/cancel`, { reason }));
  await mockDelay();
  const all = read();
  const record = find(all, id);
  if (record.status === 'COMPLETED') throw new MockApiError('COMPLETED', 409);
  const updated: ReplantingRecord = {
    ...record,
    status: 'CANCELLED',
    history: [...record.history, { action: 'CANCELLED', by, at: new Date().toISOString(), note: reason.trim() }],
  };
  write(all.map((r) => (r.id === id ? updated : r)));
  return updated;
}
