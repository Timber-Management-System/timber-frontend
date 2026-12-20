/**
 * FR-17 · Log IDs and QR tags – backend calls. Components never call fetch directly.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 *
 * Tagging the logs of a felled tree (what the backend must do in one transaction; the mock does the same):
 *   1. The FR-16 record exists, is not voided and has no active logs yet.
 *   2. Every log gets the next unique ID (BR-03) linked to the tree and its permit.
 *   3. The FR-16 record moves to "Logs tagged".
 * Nothing is deleted (BR-09): a wrong size is corrected with a reason, a wrong log is voided.
 *
 * Backend endpoints (timber-backend FR-17, TimberLogController and LogTagsExtrasController):
 *   GET  /felling/logs (a page)            POST /felling/felled-trees/{id}/logs { pieces, remarks }
 *   PUT  /felling/logs/{id}  { length, diameter, reason }
 *   POST /felling/logs/{id}/void { reason }  POST /felling/logs/printed { ids }
 * The backend moves the FR-16 record to LOGGED itself, and back to PENDING_LOGS when its last log is voided.
 * A log that left the site (in transit, received) can't be corrected or voided here: 409 MOVED.
 */
import { listFelledTrees, markFelledTreeLogged, type FelledTree } from '@/modules/felling/fr-16-felled-trees';
import { checkLogTraceable, checkUniqueLogIds } from '@/business-rules/br-03-log-traceability';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { logVolume, splitStem, toPieces } from '../schemas/log-tags.schema';
import type { LogPiece, LogTag, LogTagEvent } from '../types/log-tags.types';

const ENDPOINT = '/felling/logs';
const MOCK_KEY = 'felling.fr17.log-tags.v2';

export type LogTagErrorCode = 'NOT_FOUND' | 'VOIDED' | 'TREE_VOIDED' | 'ALREADY_TAGGED' | 'NOT_TRACEABLE' | 'MOVED';

const nextLogId = (all: LogTag[], year: string, offset: number) => {
  const prefix = `LOG-${year}-`;
  const max = all
    .filter((l) => l.logId.startsWith(prefix))
    .reduce((n, l) => Math.max(n, Number(l.logId.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1 + offset).padStart(4, '0')}`;
};

function makeLogs(
  tree: FelledTree,
  pieces: LogPiece[],
  existing: LogTag[],
  by: string,
  at: string,
  remarks = '',
  printed = false,
): LogTag[] {
  const year = (tree.fellingDate || companyToday()).slice(0, 4);
  const startId = existing.reduce((max, l) => Math.max(max, Number(l.id) || 0), 0);
  return pieces.map((piece, i) => {
    const history: LogTagEvent[] = [{ action: 'TAGGED', by, at }];
    if (printed) history.push({ action: 'PRINTED', by, at });
    return {
      id: String(startId + i + 1),
      logId: nextLogId(existing, year, i),
      felledRecordId: tree.id,
      felledRef: tree.recordId,
      treeId: tree.treeId,
      species: tree.species,
      permitId: tree.permitId,
      siteLot: tree.siteLot,
      sequence: i + 1,
      ofLogs: pieces.length,
      length: piece.length,
      diameter: piece.diameter,
      volumeM3: logVolume(piece.length, piece.diameter),
      remarks,
      status: 'ACTIVE',
      printCount: printed ? 1 : 0,
      lastPrintedAt: printed ? at : undefined,
      createdBy: by,
      createdAt: at,
      history,
    };
  });
}

/** Sample logs: the logs of every FR-16 record already marked "Logs tagged", tags printed. */
async function buildSample(): Promise<LogTag[]> {
  const felled = (await listFelledTrees())
    .filter((r) => r.status === 'LOGGED')
    .sort((a, b) => a.fellingDate.localeCompare(b.fellingDate) || a.recordId.localeCompare(b.recordId));
  const logs: LogTag[] = [];
  for (const tree of felled) {
    const pieces = toPieces(splitStem(tree.actualLength, tree.actualDiameter, tree.logCount));
    const tagged = tree.history.find((h) => h.action === 'LOGGED')?.at ?? tree.recordedAt;
    logs.push(...makeLogs(tree, pieces, logs, 'Kasun Silva', tagged, '', true));
  }
  return logs;
}

async function read(): Promise<LogTag[]> {
  const stored = readMock<LogTag[] | null>(MOCK_KEY, () => null);
  if (stored) return stored;
  const sample = await buildSample();
  writeMock(MOCK_KEY, sample);
  return sample;
}
const write = (items: LogTag[]) => writeMock(MOCK_KEY, items);

export async function listLogTags(): Promise<LogTag[]> {
  if (!USE_MOCK_API) return api.list<LogTag>(ENDPOINT);
  await mockDelay();
  return (await read()).sort((a, b) => b.logId.localeCompare(a.logId));
}

/** Felled trees whose logs can be tagged now (recorded, not voided, no logs yet). */
export async function listTreesToTag(): Promise<FelledTree[]> {
  const [felled, logs] = await Promise.all([listFelledTrees(), USE_MOCK_API ? read() : listLogTags()]);
  const tagged = new Set(logs.filter((l) => l.status === 'ACTIVE').map((l) => l.felledRecordId));
  return felled.filter((r) => r.status !== 'VOIDED' && !tagged.has(r.id));
}

export async function tagLogs(
  felledRecordId: string,
  pieces: LogPiece[],
  remarks: string,
  by: string,
): Promise<LogTag[]> {
  if (!USE_MOCK_API) return api.post<LogTag[]>(`/felling/felled-trees/${felledRecordId}/logs`, { pieces, remarks });
  await mockDelay();
  const [felled, all] = await Promise.all([listFelledTrees(), read()]);
  const tree = felled.find((r) => r.id === felledRecordId);
  if (!tree) throw new MockApiError('NOT_FOUND', 404);
  if (tree.status === 'VOIDED') throw new MockApiError('TREE_VOIDED', 409);
  if (all.some((l) => l.felledRecordId === felledRecordId && l.status === 'ACTIVE')) {
    throw new MockApiError('ALREADY_TAGGED', 409);
  }
  const created = makeLogs(tree, pieces, all, by, new Date().toISOString(), remarks.trim());
  // BR-03: every log leads back to one tree and one permit, and no ID is used twice.
  const traceable = created.every((l) => checkLogTraceable(l).ok);
  const unique = checkUniqueLogIds([...all, ...created].map((l) => l.logId)).ok;
  if (!traceable || !unique) throw new MockApiError('NOT_TRACEABLE', 422);
  write([...created, ...all]);
  await markFelledTreeLogged(tree.treeId, by);
  return created;
}

/** Records that these tags were printed (the count shows on the list). */
export async function markTagsPrinted(ids: string[], by: string): Promise<void> {
  if (!USE_MOCK_API) return api.post<void>(`${ENDPOINT}/printed`, { ids });
  const all = await read();
  const now = new Date().toISOString();
  const set = new Set(ids);
  write(
    all.map((l) =>
      set.has(l.id)
        ? {
            ...l,
            printCount: l.printCount + 1,
            lastPrintedAt: now,
            history: [...l.history, { action: 'PRINTED', by, at: now }],
          }
        : l,
    ),
  );
}

export async function correctLogTag(id: string, piece: LogPiece, reason: string, by: string): Promise<LogTag> {
  if (!USE_MOCK_API) return api.put<LogTag>(`${ENDPOINT}/${id}`, { ...piece, reason });
  await mockDelay();
  const all = await read();
  const current = all.find((l) => l.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (current.status === 'VOIDED') throw new MockApiError('VOIDED', 409);
  const changes = [
    { key: 'logTags.field.length', from: String(current.length), to: String(piece.length) },
    { key: 'logTags.field.diameter', from: String(current.diameter), to: String(piece.diameter) },
  ].filter((c) => c.from !== c.to);
  const updated: LogTag = {
    ...current,
    ...piece,
    volumeM3: logVolume(piece.length, piece.diameter),
    history: [
      ...current.history,
      { action: 'CORRECTED', by, at: new Date().toISOString(), note: reason.trim(), changes },
    ],
  };
  write(all.map((l) => (l.id === id ? updated : l)));
  return updated;
}

/** Void a log tagged by mistake (BR-09: it stays on record and its ID is never reused). */
export async function voidLogTag(id: string, reason: string, by: string): Promise<LogTag> {
  if (!USE_MOCK_API) return api.post<LogTag>(`${ENDPOINT}/${id}/void`, { reason });
  await mockDelay();
  const all = await read();
  const current = all.find((l) => l.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (current.status === 'VOIDED') throw new MockApiError('VOIDED', 409);
  const updated: LogTag = {
    ...current,
    status: 'VOIDED',
    history: [...current.history, { action: 'VOIDED', by, at: new Date().toISOString(), note: reason.trim() }],
  };
  write(all.map((l) => (l.id === id ? updated : l)));
  return updated;
}
