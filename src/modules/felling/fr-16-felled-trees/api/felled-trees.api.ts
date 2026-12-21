/**
 * FR-16 · Felled trees – backend calls. Components never call fetch directly.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 *
 * Recording a felled tree (what the backend must do in one transaction; the mock does the same):
 *   1. The FR-11 tree exists, is APPROVED (FR-12) and not a protected species (BR-02).
 *   2. Its volume is taken from the lot's FR-05 permit quota through FR-06 (BR-01, BR-06):
 *      if the quota is short, nothing is saved and FR-06 logs a blocked attempt.
 *   3. The tree is marked FELLED in FR-11.
 * Nothing is deleted (BR-09): a mistake is corrected with a reason, or the record is voided.
 *
 * Backend endpoints (timber-backend FR-16, FelledTreeController):
 *   GET  /felling/felled-trees (a page)  POST /felling/felled-trees
 *   PUT  /felling/felled-trees/{id}      { ...input, reason }
 *   POST /felling/felled-trees/{id}/void { reason }   (409 HAS_LOGS while the tree has live logs)
 *   FR-06 has no way to give quota back yet: a void or a smaller corrected volume keeps the quota
 *   counted until a quota reversal endpoint exists.
 */
import { FELLING_TEAMS, listWorkOrders } from '@/modules/felling/fr-15-work-orders';
import {
  describeQuotaError,
  listQuotaPermits,
  recordFelling,
  type QuotaApiFailure,
} from '@/modules/licence-permit/fr-06-quota-tracking';
import { listAllSiteLots } from '@/modules/site-tree/fr-10-site-lot';
import { listAllTrees, setTreeStatus, type SurveyTree } from '@/modules/site-tree/fr-11-tree-survey';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { describeChanges, stemVolume, suggestedLogs } from '../schemas/felled-trees.schema';
import type { FelledTree, FelledTreeEvent, FelledTreeInput } from '../types/felled-trees.types';

const ENDPOINT = '/felling/felled-trees';
const MOCK_KEY = 'felling.fr16.felled-trees.v2';

export type FelledTreeErrorCode =
  | 'NOT_FOUND'
  | 'VOIDED'
  | 'TREE_NOT_FOUND'
  | 'TREE_PROTECTED'
  | 'TREE_NOT_APPROVED'
  | 'TREE_ALREADY_FELLED'
  | 'NO_PERMIT'
  | 'HAS_LOGS'
  | 'UNKNOWN_WORK_ORDER'
  | 'WORK_ORDER_CLOSED'
  | 'UNKNOWN_TEAM'
  | 'UNKNOWN_COORDINATOR'
  | 'QUOTA';

/** A refusal the form can explain: t(`felledTrees.failure.${code}`), or the FR-06 quota failure. */
export class FelledTreeError extends Error {
  constructor(
    public readonly code: FelledTreeErrorCode,
    public readonly quota?: QuotaApiFailure,
  ) {
    super(code);
    this.name = 'FelledTreeError';
  }
}

/** Codes the backend sends that the form explains with felledTrees.failure.*. */
const SERVER_CODES: FelledTreeErrorCode[] = [
  'NOT_FOUND',
  'VOIDED',
  'TREE_NOT_FOUND',
  'TREE_PROTECTED',
  'TREE_NOT_APPROVED',
  'TREE_ALREADY_FELLED',
  'NO_PERMIT',
  'HAS_LOGS',
  'UNKNOWN_WORK_ORDER',
  'WORK_ORDER_CLOSED',
  'UNKNOWN_TEAM',
  'UNKNOWN_COORDINATOR',
];
/** FR-06 refusals (BR-01, BR-06): the form shows quota.failure.*. */
const QUOTA_CODES = ['QUOTA_EXCEEDED', 'QUOTA_EXHAUSTED', 'QUOTA_CHANGED', 'PERMIT_NOT_ACTIVE', 'DOCUMENT_EXPIRED'];

/** A backend refusal as the FelledTreeError the form explains; anything else is passed on as it is. */
async function serverCall<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof ApiError && error.code) {
      if (QUOTA_CODES.includes(error.code)) throw new FelledTreeError('QUOTA', describeQuotaError(error));
      if ((SERVER_CODES as string[]).includes(error.code)) throw new FelledTreeError(error.code as FelledTreeErrorCode);
    }
    throw error;
  }
}

const at = (date: string, time: string) => `${date}T${time}:00+05:30`;
const yearOf = (date: string) => date.slice(0, 4);

/**
 * The sample records are built from the FR-11 trees already marked FELLED, with the team and
 * coordinator of the lot's FR-15 work order, so the survey, the orders and this list agree.
 */
async function buildSample(): Promise<FelledTree[]> {
  const [trees, sites, orders] = await Promise.all([listAllTrees(), listAllSiteLots(), listWorkOrders()]);
  const today = companyToday();
  const felled = trees.filter((t) => t.status === 'FELLED');
  const records = felled.map((tree, i): FelledTree => {
    const site = sites.find((s) => s.id === tree.siteLotId);
    const order = orders.find(
      (o) => o.siteLotId === tree.siteLotId && (o.status === 'COMPLETED' || o.status === 'IN_PROGRESS'),
    );
    const team = FELLING_TEAMS.find((x) => x.id === order?.teamId) ?? FELLING_TEAMS[i % 2];
    const day = order ? addDays(order.scheduledDate, i % 3) : addDays(today, -(14 + ((i * 5) % 60)));
    const fellingDate = day > today ? today : day;
    const length = Math.round(tree.height * 0.8 * 10) / 10;
    const diameter = Math.round(tree.girth / Math.PI);
    const logged = fellingDate < addDays(today, -6);
    const history: FelledTreeEvent[] = [{ action: 'RECORDED', by: 'Kasun Silva', at: at(fellingDate, '16:30') }];
    if (logged) history.push({ action: 'LOGGED', by: 'Kasun Silva', at: at(addDays(fellingDate, 1), '10:05') });
    return {
      id: String(i + 1),
      recordId: '',
      fellingDate,
      workOrderId: order?.id,
      workOrderRef: order?.workOrderId,
      siteLotId: tree.siteLotId,
      siteLot: tree.siteLot,
      permitId: site?.permit ?? '',
      treeRecordId: tree.id,
      treeId: tree.treeId,
      species: tree.species,
      teamId: team.id,
      fellingTeam: team.name,
      coordinator: order?.coordinator ?? 'Asela Silva',
      actualLength: length,
      actualDiameter: diameter,
      volumeM3: stemVolume(length, diameter),
      logCount: suggestedLogs(length),
      remarks: '',
      status: logged ? 'LOGGED' : 'PENDING_LOGS',
      quotaEntryRefs: [],
      recordedBy: 'Kasun Silva',
      recordedAt: at(fellingDate, '16:30'),
      history,
    };
  });
  // Record numbers follow the felling dates.
  records.sort((a, b) => a.fellingDate.localeCompare(b.fellingDate) || a.treeId.localeCompare(b.treeId));
  records.forEach((r, i) => {
    r.recordId = `FT-${yearOf(r.fellingDate)}-${String(i + 1).padStart(4, '0')}`;
  });
  return records;
}

async function read(): Promise<FelledTree[]> {
  const stored = readMock<FelledTree[] | null>(MOCK_KEY, () => null);
  if (stored) return stored;
  const sample = await buildSample();
  writeMock(MOCK_KEY, sample);
  return sample;
}
const write = (items: FelledTree[]) => writeMock(MOCK_KEY, items);

export async function listFelledTrees(): Promise<FelledTree[]> {
  if (!USE_MOCK_API) return api.list<FelledTree>(ENDPOINT);
  await mockDelay();
  return (await read()).sort(
    (a, b) => b.fellingDate.localeCompare(a.fellingDate) || b.recordId.localeCompare(a.recordId),
  );
}

/** Trees that may be felled on a lot: approved in FR-12, not protected (BR-02), not felled yet. */
export async function listFellableTrees(siteLotId: string): Promise<SurveyTree[]> {
  const trees = await listAllTrees();
  return trees
    .filter((t) => t.siteLotId === siteLotId && t.status === 'APPROVED')
    .sort((a, b) => a.treeId.localeCompare(b.treeId));
}

function checkTree(tree: SurveyTree | undefined): asserts tree is SurveyTree {
  if (!tree) throw new FelledTreeError('TREE_NOT_FOUND');
  if (tree.status === 'PROTECTED') throw new FelledTreeError('TREE_PROTECTED');
  if (tree.status === 'FELLED') throw new FelledTreeError('TREE_ALREADY_FELLED');
  if (tree.status !== 'APPROVED') throw new FelledTreeError('TREE_NOT_APPROVED');
}

/** Takes `volumeM3` from the permit quota through FR-06. Throws FelledTreeError('QUOTA') when refused. */
async function takeQuota(
  permitId: string,
  input: { date: string; species: string; logs: number; volumeM3: number },
  by: string,
) {
  const permits = await listQuotaPermits();
  const permit = permits.find((p) => p.id === permitId || p.reference === permitId);
  if (!permit) throw new FelledTreeError('NO_PERMIT');
  try {
    const result = await recordFelling(
      {
        permitId: permit.id,
        fellingDate: input.date,
        species: input.species,
        logCount: input.logs,
        volumeM3: input.volumeM3,
        expectedPermitVersion: permit.version,
        idempotencyKey: crypto.randomUUID(),
      },
      by,
    );
    return result;
  } catch (error) {
    throw new FelledTreeError('QUOTA', describeQuotaError(error));
  }
}

export async function createFelledTree(input: FelledTreeInput, by: string): Promise<FelledTree> {
  if (!USE_MOCK_API) return serverCall(() => api.post<FelledTree>(ENDPOINT, input));
  await mockDelay();
  const [trees, sites, orders] = await Promise.all([listAllTrees(), listAllSiteLots(), listWorkOrders()]);
  const tree = trees.find((t) => t.id === input.treeRecordId);
  checkTree(tree);
  const site = sites.find((s) => s.id === tree.siteLotId);
  if (!site?.permit) throw new FelledTreeError('NO_PERMIT');
  const team = FELLING_TEAMS.find((x) => x.id === input.teamId) ?? FELLING_TEAMS[0];
  const order = orders.find((o) => o.id === input.workOrderId);
  const volumeM3 = stemVolume(input.actualLength, input.actualDiameter);

  const quota = await takeQuota(
    site.permit,
    { date: input.fellingDate, species: tree.species, logs: input.logCount, volumeM3 },
    by,
  );
  await setTreeStatus(tree.id, 'FELLED');

  const all = await read();
  const year = yearOf(input.fellingDate);
  const n = all.filter((r) => r.recordId.startsWith(`FT-${year}-`)).length + 1;
  const now = new Date().toISOString();
  const record: FelledTree = {
    ...input,
    id: String(all.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1),
    recordId: `FT-${year}-${String(n).padStart(4, '0')}`,
    workOrderId: order?.id,
    workOrderRef: order?.workOrderId,
    siteLotId: tree.siteLotId,
    siteLot: tree.siteLot,
    permitId: site.permit,
    treeId: tree.treeId,
    species: tree.species,
    fellingTeam: team.name,
    volumeM3,
    status: 'PENDING_LOGS',
    quotaEntryRefs: [quota.entry.reference],
    recordedBy: by,
    recordedAt: now,
    history: [
      {
        action: 'RECORDED',
        by,
        at: now,
        quota: {
          key: 'felledTrees.quota.taken',
          values: {
            volume: volumeM3,
            permit: site.permit,
            entry: quota.entry.reference,
            left: quota.entry.remainingAfterM3,
          },
        },
      },
    ],
  };
  write([record, ...all]);
  return record;
}

/**
 * Correct a record (BR-09: with a reason, the history keeps the old values). The tree and lot stay
 * the same; to change them, void the record and record the right tree.
 */
export async function correctFelledTree(
  id: string,
  input: FelledTreeInput,
  reason: string,
  by: string,
): Promise<FelledTree> {
  if (!USE_MOCK_API) return serverCall(() => api.put<FelledTree>(`${ENDPOINT}/${id}`, { ...input, reason }));
  await mockDelay();
  const all = await read();
  const current = all.find((r) => r.id === id);
  if (!current) throw new FelledTreeError('NOT_FOUND');
  if (current.status === 'VOIDED') throw new FelledTreeError('VOIDED');
  const volumeM3 = stemVolume(input.actualLength, input.actualDiameter);
  const extra = Math.round((volumeM3 - current.volumeM3) * 1000) / 1000;
  let quotaNote: FelledTreeEvent['quota'];
  const refs = [...current.quotaEntryRefs];
  if (extra > 0) {
    const quota = await takeQuota(
      current.permitId,
      { date: input.fellingDate, species: current.species, logs: input.logCount, volumeM3: extra },
      by,
    );
    refs.push(quota.entry.reference);
    quotaNote = {
      key: 'felledTrees.quota.extra',
      values: { volume: extra, entry: quota.entry.reference, left: quota.entry.remainingAfterM3 },
    };
  } else if (extra < 0) {
    quotaNote = { key: 'felledTrees.quota.notReturned', values: { volume: -extra } };
  }
  const team = FELLING_TEAMS.find((x) => x.id === input.teamId) ?? FELLING_TEAMS[0];
  const now = new Date().toISOString();
  const updated: FelledTree = {
    ...current,
    fellingDate: input.fellingDate,
    teamId: team.id,
    fellingTeam: team.name,
    coordinator: input.coordinator,
    actualLength: input.actualLength,
    actualDiameter: input.actualDiameter,
    volumeM3,
    logCount: input.logCount,
    remarks: input.remarks,
    quotaEntryRefs: refs,
    history: [
      ...current.history,
      {
        action: 'CORRECTED',
        by,
        at: now,
        note: reason.trim(),
        changes: describeChanges(current, input),
        ...(quotaNote ? { quota: quotaNote } : {}),
      },
    ],
  };
  write(all.map((r) => (r.id === id ? updated : r)));
  return updated;
}

/** Void a record made by mistake (BR-09: it stays on record). The tree can be felled again. */
export async function voidFelledTree(id: string, reason: string, by: string): Promise<FelledTree> {
  if (!USE_MOCK_API) return serverCall(() => api.post<FelledTree>(`${ENDPOINT}/${id}/void`, { reason }));
  await mockDelay();
  const all = await read();
  const current = all.find((r) => r.id === id);
  if (!current) throw new FelledTreeError('NOT_FOUND');
  if (current.status === 'VOIDED') throw new FelledTreeError('VOIDED');
  await setTreeStatus(current.treeRecordId, 'APPROVED').catch(() => undefined);
  const updated: FelledTree = {
    ...current,
    status: 'VOIDED',
    history: [
      ...current.history,
      {
        action: 'VOIDED',
        by,
        at: new Date().toISOString(),
        note: reason.trim(),
        quota: { key: 'felledTrees.quota.notReturned', values: { volume: current.volumeM3 } },
      },
    ],
  };
  write(all.map((r) => (r.id === id ? updated : r)));
  return updated;
}

/** FR-17 calls this when the logs of a felled tree are tagged (the backend does it itself when tagging). */
export async function markFelledTreeLogged(treeId: string, by: string): Promise<void> {
  if (!USE_MOCK_API) return;
  const all = await read();
  const current = all.find((r) => r.treeId === treeId && r.status === 'PENDING_LOGS');
  if (!current) return;
  const updated: FelledTree = {
    ...current,
    status: 'LOGGED',
    history: [...current.history, { action: 'LOGGED', by, at: new Date().toISOString() }],
  };
  write(all.map((r) => (r.id === current.id ? updated : r)));
}
