/**
 * FR-12 · Tree approval – backend calls. The queue is not a copy: it reads the FR-11 survey, the FR-10
 * lot of each tree, the lot's permit from FR-06 and the FR-13 protected list, so a decision here is
 * what FR-15 / FR-16 see (only APPROVED trees can be felled) and what the dashboards count.
 *
 * Approving runs every check in ../schemas/approval-checks.ts again; a failed check stops it.
 * Decisions are never deleted (BR-09): a rejected tree, or an approved tree that is not felled yet,
 * can be re-opened with a reason and decided again. Every step is kept in the tree's history.
 *
 * Backend (site/fr12_tree_approval, TreeApprovalController), which runs the same checks again:
 *   GET  /site-tree/tree-approvals                       the joined queue below (paged)
 *   POST /site-tree/tree-approvals/{treeId}/approve  { note }
 *   POST /site-tree/tree-approvals/{treeId}/reject   { reason }
 *   POST /site-tree/tree-approvals/{treeId}/reopen   { reason }
 */
import { listQuotaPermits } from '@/modules/licence-permit/fr-06-quota-tracking';
import { listAllSiteLots } from '@/modules/site-tree/fr-10-site-lot';
import { listAllTrees, setTreeStatus, type SurveyTree, type TreeStatus } from '@/modules/site-tree/fr-11-tree-survey';
import { getSpecies } from '@/modules/site-tree/fr-13-protected-species';
import { ApiError, api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { allPassed, approvalChecks, freeQuota, reasonOk, speciesMatches } from '../schemas/approval-checks';
import type {
  ApprovalAction,
  ApprovalCheckKey,
  ApprovalEvent,
  ApprovalStatus,
  PermitSnapshot,
  Tree,
} from '../types/tree';

const ENDPOINT = '/site-tree/tree-approvals';
const MOCK_KEY = 'site-tree.fr12.approval-history.v1';

export class ApprovalError extends Error {
  constructor(
    readonly code: 'NOT_FOUND' | 'NOT_PENDING' | 'NOT_DECIDED' | 'CHECKS' | 'REASON',
    readonly failed: ApprovalCheckKey[] = [],
  ) {
    super(code);
  }
}

/** Backend error codes as the page's ApprovalError codes. */
const SERVER_CODES: Record<string, ApprovalError['code']> = {
  NOT_FOUND: 'NOT_FOUND',
  NOT_PENDING: 'NOT_PENDING',
  NOT_DECIDED: 'NOT_DECIDED',
  APPROVAL_CHECKS_FAILED: 'CHECKS',
  SELF_APPROVAL_NOT_ALLOWED: 'CHECKS',
  REASON_REQUIRED: 'REASON',
};

/** Calls the backend and turns its errors into ApprovalError, so the page shows the same messages. */
async function decideOnServer(path: string, body: object): Promise<Tree> {
  try {
    return await api.post<Tree>(`${ENDPOINT}/${path}`, body);
  } catch (e) {
    const code = e instanceof ApiError && e.code ? SERVER_CODES[e.code] : undefined;
    if (!code) throw e;
    const details = (e as ApiError).body as { details?: { failed?: ApprovalCheckKey[] } } | undefined;
    const failed =
      (e as ApiError).code === 'SELF_APPROVAL_NOT_ALLOWED'
        ? (['independentReviewer'] as ApprovalCheckKey[])
        : (details?.details?.failed ?? []);
    throw new ApprovalError(code, failed);
  }
}

const STATUS: Record<TreeStatus, ApprovalStatus> = {
  PENDING_APPROVAL: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  PROTECTED: 'PROTECTED',
  FELLED: 'FELLED',
};

type History = Record<string, ApprovalEvent[]>;

const SAMPLE_REASONS = [
  'Photo does not show the full crown; please retake it.',
  'GPS point falls outside the lot boundary.',
  'Girth looks wrong for the height; measure the tree again.',
];

/** Sample history for the trees the FR-11 sample data already shows as decided. */
function sampleHistory(trees: SurveyTree[]): History {
  const history: History = {};
  trees.forEach((tree, i) => {
    const day = addDays(tree.surveyedAt.slice(0, 10), 2);
    const at = `${day}T10:${String(10 + (i % 40)).padStart(2, '0')}:00+05:30`;
    if (tree.status === 'APPROVED' || tree.status === 'FELLED') {
      history[tree.id] = [{ action: 'APPROVED', by: 'Asela Silva', at, note: '' }];
    } else if (tree.status === 'REJECTED') {
      history[tree.id] = [
        { action: 'REJECTED', by: 'Asela Silva', at, note: SAMPLE_REASONS[i % SAMPLE_REASONS.length] },
      ];
    }
  });
  return history;
}

async function readHistory(trees: SurveyTree[]): Promise<History> {
  const stored = readMock<History | null>(MOCK_KEY, () => null);
  if (stored) return stored;
  const sample = sampleHistory(trees);
  writeMock(MOCK_KEY, sample);
  return sample;
}

async function buildQueue(): Promise<Tree[]> {
  const [trees, lots, permits, species] = await Promise.all([
    listAllTrees(),
    listAllSiteLots(),
    listQuotaPermits(),
    getSpecies(),
  ]);
  const history = await readHistory(trees);
  const protectedList = species.filter((s) => s.status === 'PROTECTED').map((s) => s.name);
  const restrictedList = species.filter((s) => s.status === 'RESTRICTED').map((s) => s.name);
  const lotById = new Map(lots.map((l) => [l.id, l]));
  const permitByRef = new Map(permits.map((p) => [p.reference, p]));

  // Volume already promised on each permit: approved trees that are not felled yet.
  const committed = new Map<string, number>();
  for (const tree of trees) {
    if (tree.status !== 'APPROVED') continue;
    const ref = lotById.get(tree.siteLotId)?.permit ?? '';
    committed.set(ref, (committed.get(ref) ?? 0) + tree.volume);
  }

  return trees.map((tree): Tree => {
    const permitId = lotById.get(tree.siteLotId)?.permit ?? '';
    const p = permitByRef.get(permitId);
    const permit: PermitSnapshot | null = p
      ? {
          reference: p.reference,
          status: p.status,
          validUntil: p.validUntil,
          species: p.species,
          allocatedM3: p.allocatedM3,
          usedM3: p.usedM3,
        }
      : null;
    // A tree that is approved already counts in "committed"; take it out so its own row reads right.
    const committedM3 = (committed.get(permitId) ?? 0) - (tree.status === 'APPROVED' ? tree.volume : 0);
    return {
      id: tree.id,
      treeCode: tree.treeId,
      species: tree.species,
      siteLotId: tree.siteLotId,
      lot: tree.siteLot,
      latitude: tree.latitude,
      longitude: tree.longitude,
      girthCm: tree.girth,
      heightM: tree.height,
      volumeM3: tree.volume,
      photo: tree.photo,
      notes: tree.notes,
      surveyedBy: tree.surveyedBy,
      surveyedAt: tree.surveyedAt,
      status: STATUS[tree.status],
      permitId,
      permit,
      committedM3: Math.round(committedM3 * 1000) / 1000,
      quotaLeftM3: Math.max(0, freeQuota(permit, committedM3)),
      isProtected: tree.status === 'PROTECTED' || speciesMatches(tree.species, protectedList),
      isRestricted: speciesMatches(tree.species, restrictedList),
      history: history[tree.id] ?? [],
    };
  });
}

/** The whole queue, pending trees first, then newest survey first. */
export async function getTrees(): Promise<Tree[]> {
  if (!USE_MOCK_API) return api.list<Tree>(ENDPOINT);
  await mockDelay();
  const order: ApprovalStatus[] = ['PENDING', 'PROTECTED', 'APPROVED', 'REJECTED', 'FELLED'];
  return (await buildQueue()).sort(
    (a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.surveyedAt.localeCompare(a.surveyedAt),
  );
}

/** The checks for one tree, as the given approver would see them. */
export function getApprovalChecks(tree: Tree, approver?: string) {
  return approvalChecks({ ...tree, today: companyToday(), approver });
}

async function findTree(id: string): Promise<Tree> {
  const tree = (await buildQueue()).find((t) => t.id === id);
  if (!tree) throw new ApprovalError('NOT_FOUND');
  return tree;
}

async function decide(tree: Tree, status: TreeStatus, action: ApprovalAction, by: string, note: string) {
  await setTreeStatus(tree.id, status);
  const all = readMock<History>(MOCK_KEY, () => ({}));
  const event: ApprovalEvent = { action, by, at: new Date().toISOString(), note: note.trim() };
  writeMock(MOCK_KEY, { ...all, [tree.id]: [...(all[tree.id] ?? []), event] });
}

export async function approveTree(id: string, by: string, note = ''): Promise<Tree> {
  if (!USE_MOCK_API) return decideOnServer(`${encodeURIComponent(id)}/approve`, { note });
  await mockDelay();
  const tree = await findTree(id);
  if (tree.status !== 'PENDING') throw new ApprovalError('NOT_PENDING');
  const checks = getApprovalChecks(tree, by);
  if (!allPassed(checks)) {
    throw new ApprovalError(
      'CHECKS',
      checks.filter((c) => !c.passed).map((c) => c.key),
    );
  }
  await decide(tree, 'APPROVED', 'APPROVED', by, note);
  return findTree(id);
}

export async function rejectTree(id: string, reason: string, by: string): Promise<Tree> {
  if (!USE_MOCK_API) return decideOnServer(`${encodeURIComponent(id)}/reject`, { reason });
  await mockDelay();
  if (!reasonOk(reason)) throw new ApprovalError('REASON');
  const tree = await findTree(id);
  if (tree.status !== 'PENDING') throw new ApprovalError('NOT_PENDING');
  await decide(tree, 'REJECTED', 'REJECTED', by, reason);
  return findTree(id);
}

/** Back to the queue: a rejected tree, or an approved tree that has not been felled. */
export async function reopenTree(id: string, reason: string, by: string): Promise<Tree> {
  if (!USE_MOCK_API) return decideOnServer(`${encodeURIComponent(id)}/reopen`, { reason });
  await mockDelay();
  if (!reasonOk(reason)) throw new ApprovalError('REASON');
  const tree = await findTree(id);
  if (tree.status !== 'APPROVED' && tree.status !== 'REJECTED') throw new ApprovalError('NOT_DECIDED');
  await decide(tree, 'PENDING_APPROVAL', 'REOPENED', by, reason);
  return findTree(id);
}
