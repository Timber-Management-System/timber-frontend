/**
 * FR-47 wage inputs API. Components call these functions, never fetch.
 *
 * Wages are personal data: the backend must only return amounts to roles that may see them
 * (Accountant, Owner, Auditor). Approved records are never edited or deleted (BR-09): a correction
 * is an adjustment with a reason, kept in the record's history. Approval is four-eyes (BR-07).
 *
 * TODO: endpoints are not in docs/api/ yet; paths are placeholders to confirm with the backend.
 * TODO: approved weekly totals feed labour cost in FR-46 costing.
 */
import { checkCanApprove } from '@/business-rules/br-07-approvals';
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { WageData, WageInput, WageRecord, Worker } from '../types/wages.types';
import { checkWageDeadline, wageProblems, weekEnd, weekStart, type Crew } from '../utils/wages';

const ENDPOINT = '/finance/wages'; // TODO: confirm with docs/api/
const KEY = 'fr47-wages-v1';

export type WageErrorCode =
  | 'INVALID_NUMBERS'
  | 'ENTRY_TOO_LATE'
  | 'FUTURE_DATE'
  | 'DUPLICATE'
  | 'DUPLICATE_WORKER'
  | 'REASON_REQUIRED'
  | 'SELF_APPROVAL'
  | 'NOT_AN_APPROVER'
  | 'WRONG_STATUS'
  | 'NOT_FOUND';

export interface Actor {
  id: string;
  name: string;
}

const WORKERS: Worker[] = [
  { id: 'W-101', name: 'Sunil Perera', crew: 'FELLING', site: 'Kurunegala – Block A', dailyRate: 3_200, otRate: 550 },
  { id: 'W-102', name: 'Nimal Bandara', crew: 'FELLING', site: 'Kurunegala – Block A', dailyRate: 3_000, otRate: 500 },
  { id: 'W-103', name: 'Ruwan Kumara', crew: 'FELLING', site: 'Matale – Block C', dailyRate: 3_000, otRate: 500 },
  { id: 'W-201', name: 'Ajith Kumara', crew: 'TRANSPORT', site: 'Fleet', dailyRate: 3_500, otRate: 600 },
  { id: 'W-202', name: 'Sunil Rathnayake', crew: 'TRANSPORT', site: 'Fleet', dailyRate: 3_500, otRate: 600 },
  { id: 'W-301', name: 'Chaminda Silva', crew: 'SAWMILL', site: 'Main sawmill', dailyRate: 3_400, otRate: 575 },
  { id: 'W-302', name: 'Pradeep Jayawardena', crew: 'SAWMILL', site: 'Main sawmill', dailyRate: 3_100, otRate: 525 },
  { id: 'W-303', name: 'Kasun Fernando', crew: 'SAWMILL', site: 'Main sawmill', dailyRate: 2_900, otRate: 500 },
  { id: 'W-401', name: 'Dilini Herath', crew: 'YARD', site: 'Main yard', dailyRate: 3_000, otRate: 500 },
  { id: 'W-402', name: 'Mahesh Gunawardena', crew: 'YARD', site: 'Main yard', dailyRate: 2_800, otRate: 475 },
];

function seed(): WageData {
  const thisWeek = weekStart(companyToday());
  const weeks = [addDays(thisWeek, -14), addDays(thisWeek, -7)];
  const records: WageRecord[] = [];
  let n = 1;
  weeks.forEach((start, wi) => {
    for (const worker of WORKERS) {
      const days = worker.crew === 'TRANSPORT' ? 6 : 5 + ((n + wi) % 2);
      records.push({
        id: `wg-${String(n++).padStart(3, '0')}`,
        workerId: worker.id,
        weekStart: start,
        daysWorked: days,
        dailyRate: worker.dailyRate,
        otHours: worker.crew === 'SAWMILL' ? 6 : (n % 3) * 2,
        otRate: worker.otRate,
        allowances: worker.crew === 'FELLING' ? 1_500 : 0,
        deductions: 800,
        status: wi === 0 ? 'APPROVED' : worker.crew === 'YARD' ? 'SUBMITTED' : 'APPROVED',
        enteredBy: 'Tharindu Gunawardena',
        enteredAt: `${addDays(start, 7)}T16:30:00+05:30`,
        approvedBy: wi === 0 || worker.crew !== 'YARD' ? 'Nuwan Wijeratne' : undefined,
        adjustments: [],
      });
    }
  });
  // One correction already made, to show the history.
  records[2].adjustments.push({
    at: `${addDays(weeks[0], 9)}T10:00:00+05:30`,
    by: 'Tharindu Gunawardena',
    reason: 'Overtime on Saturday was missed on the timesheet',
    changes: [{ field: 'otHours', from: 0, to: 4 }],
  });
  records[2].otHours = 4;
  const output: WageData['output'] = {};
  weeks.forEach((start, i) => {
    output[start] = { FELLING: 38 + i * 4, TRANSPORT: 52 + i * 3, SAWMILL: 24 + i * 2, YARD: 30 + i };
  });
  return { workers: WORKERS, records, output };
}

const read = () => readMock(KEY, seed);
const fail = (code: WageErrorCode, status = 422): never => {
  throw new MockApiError(code, status);
};

export async function loadWages(): Promise<WageData> {
  if (!USE_MOCK_API) return api.get<WageData>(ENDPOINT);
  await mockDelay();
  return read();
}

/** Register a worker so wage records can be entered for them (POST /finance/workers). */
export async function addWorker(worker: Worker): Promise<Worker> {
  if (!USE_MOCK_API) {
    await api.post('/finance/workers', {
      workerCode: worker.id,
      fullName: worker.name,
      crew: worker.crew,
      site: worker.site,
      dailyRate: worker.dailyRate,
      overtimeRate: worker.otRate,
    });
    return worker;
  }
  await mockDelay();
  const data = read();
  if (data.workers.some((w) => w.id.toLowerCase() === worker.id.toLowerCase())) fail('DUPLICATE_WORKER', 409);
  data.workers = [...data.workers, worker];
  writeMock(KEY, data);
  return worker;
}

/** S-18.20 Add wage record: one worker, one week. */
export async function addWageRecord(input: WageInput, by: Actor): Promise<WageRecord> {
  if (!USE_MOCK_API) return api.post<WageRecord>(ENDPOINT, input);
  await mockDelay();
  if (wageProblems(input).length) fail('INVALID_NUMBERS');
  const start = weekStart(input.weekStart);
  const deadline = checkWageDeadline(weekEnd(start), companyToday());
  if (!deadline.ok) fail(deadline.code as WageErrorCode);
  const data = read();
  if (data.records.some((r) => r.workerId === input.workerId && r.weekStart === start)) fail('DUPLICATE', 409);
  const record: WageRecord = {
    ...input,
    id: `wg-${Date.now().toString(36)}`,
    weekStart: start,
    status: 'SUBMITTED',
    enteredBy: by.name,
    enteredAt: new Date().toISOString(),
    adjustments: [],
  };
  data.records.unshift(record);
  writeMock(KEY, data);
  return record;
}

const AMOUNT_FIELDS = ['daysWorked', 'dailyRate', 'otHours', 'otRate', 'allowances', 'deductions'] as const;

/** Correct a record (BR-09): old and new values and the reason are kept; approved records need approval again. */
export async function adjustWageRecord(
  id: string,
  values: Pick<WageInput, (typeof AMOUNT_FIELDS)[number]>,
  reason: string,
  by: Actor,
): Promise<WageRecord> {
  if (!USE_MOCK_API) return api.post<WageRecord>(`${ENDPOINT}/${id}/adjustments`, { ...values, reason });
  await mockDelay();
  if (!checkAdjustmentReason(reason).ok) fail('REASON_REQUIRED');
  if (wageProblems(values).length) fail('INVALID_NUMBERS');
  const data = read();
  const record = data.records.find((r) => r.id === id) ?? fail('NOT_FOUND', 404);
  const changes = AMOUNT_FIELDS.filter((f) => record[f] !== values[f]).map((f) => ({
    field: f,
    from: record[f],
    to: values[f],
  }));
  if (!changes.length) return record;
  for (const c of changes) record[c.field] = c.to;
  record.adjustments.push({ at: new Date().toISOString(), by: by.name, reason: reason.trim(), changes });
  record.status = 'SUBMITTED';
  record.approvedBy = undefined;
  writeMock(KEY, data);
  return record;
}

/** Approve a week's submitted records (BR-07: not the ones you entered or adjusted yourself). */
export async function approveWageRecords(ids: string[], by: Actor & { canApprove: boolean }): Promise<number> {
  if (!USE_MOCK_API) return api.post<number>(`${ENDPOINT}/approve`, { ids });
  await mockDelay();
  const data = read();
  let approved = 0;
  for (const id of ids) {
    const r = data.records.find((x) => x.id === id);
    if (!r || r.status !== 'SUBMITTED') continue;
    const lastEditor = r.adjustments.at(-1)?.by ?? r.enteredBy;
    // BR-07 four-eyes. Its action list has no wage entry yet, so the adjustment action is used.
    const check = checkCanApprove({
      action: 'STOCK_ADJUSTMENT',
      requestedBy: lastEditor,
      approverId: by.name,
      approverCanApprove: by.canApprove,
    });
    if (!check.ok) {
      if (ids.length === 1) fail(check.code as WageErrorCode, 403);
      continue;
    }
    r.status = 'APPROVED';
    r.approvedBy = by.name;
    approved++;
  }
  writeMock(KEY, data);
  return approved;
}

const CODES: WageErrorCode[] = [
  'INVALID_NUMBERS',
  'ENTRY_TOO_LATE',
  'FUTURE_DATE',
  'DUPLICATE',
  'DUPLICATE_WORKER',
  'REASON_REQUIRED',
  'SELF_APPROVAL',
  'NOT_AN_APPROVER',
  'WRONG_STATUS',
  'NOT_FOUND',
];

export function wagesErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : (err as { body?: { code?: string } })?.body?.code;
  return CODES.includes(code as WageErrorCode) ? `wages.errors.${code}` : 'common.saveError';
}

export type { Crew };
