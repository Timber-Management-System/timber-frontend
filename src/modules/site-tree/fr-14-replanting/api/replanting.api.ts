/**
 * FR-14 · Replanting – backend calls. Lots come from FR-10, teams from FR-15, and the trees felled
 * on each lot from FR-16, so the page can show planted against felled.
 *
 * PROPOSED endpoints (not in docs/api yet – confirm with the backend team):
 *   GET  /site-tree/replanting            POST /site-tree/replanting
 *   PUT  /site-tree/replanting/{id}       { ...input, reason }
 *   POST /site-tree/replanting/{id}/cancel { reason }
 */
import { listFelledTrees } from '@/modules/felling/fr-16-felled-trees';
import { FELLING_TEAMS } from '@/modules/felling/fr-15-work-orders';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { ReplantingInput, ReplantingRecord, ReplantingStatus } from '../types/replanting.types';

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

export async function listReplantingRecords(): Promise<ReplantingRecord[]> {
  if (!USE_MOCK_API) return api.get<ReplantingRecord[]>(ENDPOINT);
  await mockDelay();
  return read().sort((a, b) => b.plantingDate.localeCompare(a.plantingDate));
}

/** Trees felled (FR-16, not voided) per lot id, to compare with what was planted. */
export async function felledPerLot(): Promise<Record<string, number>> {
  const felled = await listFelledTrees();
  const out: Record<string, number> = {};
  for (const f of felled) if (f.status !== 'VOIDED') out[f.siteLotId] = (out[f.siteLotId] ?? 0) + 1;
  return out;
}

export async function createReplantingRecord(input: ReplantingInput, by: string): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) return api.post<ReplantingRecord>(ENDPOINT, input);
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
): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) return api.put<ReplantingRecord>(`${ENDPOINT}/${id}`, { ...input, reason });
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
  if (!USE_MOCK_API) return api.post<ReplantingRecord>(`${ENDPOINT}/${id}/cancel`, { reason });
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
