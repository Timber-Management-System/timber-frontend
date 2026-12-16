/**
 * FR-55 export & scheduled reports API. Components call these functions, never fetch.
 *
 * Schedules and their run history are server-side jobs: the server renders the file (PDF, Excel or
 * CSV) and emails it. "Export now" for reports whose data the browser already has builds the CSV
 * or PDF in the browser.
 *
 * Backend (REPORTS read; create for a new schedule; update to change, pause, resume or run):
 *   GET  /reports/schedules -> Schedule[] (last changed first)
 *   POST /reports/schedules (ScheduleInput) -> 201 Schedule
 *   PUT  /reports/schedules/{id} (ScheduleInput) -> Schedule (the owner stays)
 *     422 NAME_REQUIRED, INVALID_TIME, INVALID_DAY, INVALID_EMAIL, RECIPIENT_REQUIRED,
 *     TOO_MANY_RECIPIENTS, INVALID_REPORT; 404 NOT_FOUND
 *   POST /reports/schedules/{id}/pause | /resume -> Schedule
 *   POST /reports/schedules/{id}/run -> ExportRun: DELIVERED, or FAILED with error NOT_AVAILABLE,
 *     RENDER_FAILED, MAILBOX_FULL or MAIL_FAILED
 *   GET  /reports/runs -> ExportRun[] (newest first, at most 200)
 *   GET  /reports/runs/{id}/file -> the file the run produced
 *   POST /reports/runs/{id}/share { days } -> { token, path, expiresAt } (path needs a signed-in user)
 * The server runs due schedules every 5 minutes and retries failed runs (3 attempts in all).
 */
import { listQuotaPermits } from '@/modules/licence-permit/fr-06-quota-tracking/api/quota.api';
import { listExpiringDocuments } from '@/modules/licence-permit/fr-07-expiry-alerts/api/expiry.api';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday, diffDays } from '@/shared/lib/dates';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';
import { invoiceBalance, invoiceDisplayStatus, invoicePaid, invoiceTotals } from '@/shared/types/sales-ledger';

import type { ExportSource } from '../utils/catalog';
import { scheduleProblems, toCsv, type Coverage, type ExportFormat, type Frequency } from '../utils/schedule';

const ENDPOINT = { schedules: '/reports/schedules', runs: '/reports/runs' };
const KEY = 'fr55-schedules-v1';

export interface Schedule {
  id: string;
  name: string;
  reportId: string;
  format: ExportFormat;
  frequency: Frequency;
  day: number;
  time: string;
  coverage: Coverage;
  recipients: string;
  active: boolean;
  owner: string;
  updatedAt: string;
}

export type ScheduleInput = Omit<Schedule, 'id' | 'owner' | 'updatedAt'>;

export type RunStatus = 'DELIVERED' | 'FAILED' | 'RUNNING';

export interface ExportRun {
  id: string;
  scheduleId?: string;
  reportId: string;
  format: ExportFormat;
  /** Company date-time "YYYY-MM-DDTHH:mm". */
  at: string;
  status: RunStatus;
  recipients: string;
  rows?: number;
  sizeKb?: number;
  error?: string;
  by: string;
}

interface State {
  schedules: Schedule[];
  runs: ExportRun[];
}

function seed(): State {
  const today = companyToday();
  const at = (days: number, time: string) => `${addDays(today, days)}T${time}`;
  const schedules: Schedule[] = [
    {
      id: 'sch-001',
      name: 'Weekly permit utilization',
      reportId: 'permit-utilization',
      format: 'PDF',
      frequency: 'WEEKLY',
      day: 1,
      time: '07:00',
      coverage: 'SNAPSHOT',
      recipients: 'compliance@timbertrack.lk, owner@timbertrack.lk',
      active: true,
      owner: 'Nimal Perera',
      updatedAt: at(-20, '09:10'),
    },
    {
      id: 'sch-002',
      name: 'Monthly sales & receivables',
      reportId: 'sales-receivables',
      format: 'XLSX',
      frequency: 'MONTHLY',
      day: 1,
      time: '06:30',
      coverage: 'PREVIOUS_MONTH',
      recipients: 'accounts@timbertrack.lk',
      active: true,
      owner: 'Tharindu Gunawardena',
      updatedAt: at(-45, '15:00'),
    },
    {
      id: 'sch-003',
      name: 'Daily yield check',
      reportId: 'felling-production',
      format: 'PDF',
      frequency: 'DAILY',
      day: 0,
      time: '18:00',
      coverage: 'PREVIOUS_DAY',
      recipients: 'sawmill@timbertrack.lk',
      active: false,
      owner: 'Anura Wijesinghe',
      updatedAt: at(-6, '11:30'),
    },
  ];
  const runs: ExportRun[] = [
    {
      id: 'run-006',
      scheduleId: 'sch-001',
      reportId: 'permit-utilization',
      format: 'PDF',
      at: at(-1, '07:00'),
      status: 'DELIVERED',
      recipients: schedules[0].recipients,
      rows: 6,
      sizeKb: 184,
      by: 'Scheduler',
    },
    {
      id: 'run-005',
      scheduleId: 'sch-003',
      reportId: 'felling-production',
      format: 'PDF',
      at: at(-6, '18:00'),
      status: 'FAILED',
      recipients: schedules[2].recipients,
      error: 'MAILBOX_FULL',
      by: 'Scheduler',
    },
    {
      id: 'run-004',
      scheduleId: 'sch-001',
      reportId: 'permit-utilization',
      format: 'PDF',
      at: at(-8, '07:00'),
      status: 'DELIVERED',
      recipients: schedules[0].recipients,
      rows: 6,
      sizeKb: 181,
      by: 'Scheduler',
    },
    {
      id: 'run-003',
      scheduleId: 'sch-002',
      reportId: 'sales-receivables',
      format: 'XLSX',
      at: at(-7, '06:30'),
      status: 'DELIVERED',
      recipients: schedules[1].recipients,
      rows: 9,
      sizeKb: 22,
      by: 'Scheduler',
    },
  ];
  return { schedules, runs };
}

const read = () => readMock<State>(KEY, seed);
const fail = (code: string, status = 422): never => {
  throw new MockApiError(code, status);
};
const nowStamp = () => {
  const d = new Date();
  return `${companyToday()}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export async function loadExports(): Promise<State> {
  if (!USE_MOCK_API) {
    const [schedules, runs] = await Promise.all([
      api.get<Schedule[]>(ENDPOINT.schedules),
      api.get<ExportRun[]>(ENDPOINT.runs),
    ]);
    return { schedules, runs };
  }
  await mockDelay();
  return read();
}

/** S-20.2 create or update a schedule. */
export async function saveSchedule(input: ScheduleInput, id: string | undefined, by: string): Promise<Schedule> {
  if (!USE_MOCK_API) {
    return id ? api.put<Schedule>(`${ENDPOINT.schedules}/${id}`, input) : api.post<Schedule>(ENDPOINT.schedules, input);
  }
  await mockDelay();
  const problems = scheduleProblems(input);
  if (problems.length) fail(problems[0]);
  const state = read();
  const existing = id ? (state.schedules.find((s) => s.id === id) ?? fail('NOT_FOUND', 404)) : undefined;
  const saved: Schedule = {
    ...input,
    name: input.name.trim(),
    id: existing?.id ?? `sch-${Date.now().toString(36)}`,
    owner: existing?.owner ?? by,
    updatedAt: nowStamp(),
  };
  state.schedules = existing
    ? state.schedules.map((s) => (s.id === saved.id ? saved : s))
    : [saved, ...state.schedules];
  writeMock(KEY, state);
  return saved;
}

/** Pause or resume. Schedules are never deleted, so their run history stays (BR-09). */
export async function setScheduleActive(id: string, active: boolean): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${ENDPOINT.schedules}/${id}/${active ? 'resume' : 'pause'}`, {});
    return;
  }
  await mockDelay();
  const state = read();
  const s = state.schedules.find((x) => x.id === id) ?? fail('NOT_FOUND', 404);
  s.active = active;
  s.updatedAt = nowStamp();
  writeMock(KEY, state);
}

/** "Run now" / "Retry": the server renders and emails the report. Mock: recorded as delivered. */
export async function runScheduleNow(id: string, by: string): Promise<ExportRun> {
  if (!USE_MOCK_API) return api.post<ExportRun>(`${ENDPOINT.schedules}/${id}/run`, {});
  await mockDelay();
  const state = read();
  const s = state.schedules.find((x) => x.id === id) ?? fail('NOT_FOUND', 404);
  const run: ExportRun = {
    id: `run-${Date.now().toString(36)}`,
    scheduleId: s.id,
    reportId: s.reportId,
    format: s.format,
    at: nowStamp(),
    status: 'DELIVERED',
    recipients: s.recipients,
    rows: 8,
    sizeKb: s.format === 'PDF' ? 176 : 21,
    by,
  };
  state.runs.unshift(run);
  writeMock(KEY, state);
  return run;
}

export type Cell = string | number;

/** The rows of an "Export now", before they become a CSV or a PDF. Values are raw (codes, ISO dates). */
export interface ExportRows {
  /** File name without extension, e.g. "sales-receivables_2026-01-01_2026-12-09". */
  name: string;
  rows: Cell[][];
}

/** S-11.7 Export now: reads the report's rows for the chosen period from data the browser already has. */
export async function exportRows(
  source: ExportSource,
  reportId: string,
  range: { from: string; to: string },
): Promise<ExportRows> {
  const today = companyToday();
  let rows: Cell[][] = [];
  if (source === 'invoices') {
    const ledger = readLedger();
    rows = ledger.invoices
      .filter((i) => i.status !== 'DRAFT' && i.issueDate >= range.from && i.issueDate <= range.to)
      .map((i) => {
        const customer = ledger.customers.find((c) => c.code === i.customerCode);
        return [
          i.number,
          i.customerCode,
          customer?.name ?? '',
          i.issueDate,
          i.dueDate,
          invoiceTotals(i).total,
          invoicePaid(i.id, ledger.payments),
          invoiceBalance(i, ledger),
          invoiceDisplayStatus(i, ledger, today),
        ];
      });
  } else if (source === 'permits') {
    rows = (await listQuotaPermits()).map((p) => [
      p.reference,
      p.siteName,
      p.species.join(' / '),
      p.allocatedM3,
      p.usedM3,
      Math.round((p.allocatedM3 - p.usedM3) * 100) / 100,
      p.status,
      p.validUntil,
    ]);
  } else {
    rows = (await listExpiringDocuments())
      .filter((d) => d.status === 'ACTIVE')
      .map((d) => [d.reference, d.kind, d.holder, d.expiresOn, diffDays(today, d.expiresOn)]);
  }
  return { name: `${reportId}_${range.from === range.to ? range.to : `${range.from}_${range.to}`}`, rows };
}

/** Notes a downloaded export in the delivery log. Mock only: the server logs its own exports. */
export function logExport(reportId: string, format: ExportFormat, rows: number, bytes: number, by: string) {
  if (!USE_MOCK_API) return;
  const state = read();
  state.runs.unshift({
    id: `run-${Date.now().toString(36)}`,
    reportId,
    format,
    at: nowStamp(),
    status: 'DELIVERED',
    recipients: '',
    rows,
    sizeKb: Math.max(1, Math.round(bytes / 1024)),
    by,
  });
  writeMock(KEY, state);
}

/** Starts a browser download of a CSV (with a BOM so Excel reads Sinhala and Tamil correctly). Returns its size. */
export function downloadCsv(name: string, headings: string[], rows: Cell[][]): number {
  const content = toCsv(headings, rows);
  const blob = new Blob(['﻿', content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob.size;
}

const CODES = [
  'NAME_REQUIRED',
  'INVALID_TIME',
  'INVALID_DAY',
  'INVALID_EMAIL',
  'RECIPIENT_REQUIRED',
  'TOO_MANY_RECIPIENTS',
  'INVALID_REPORT',
  'NOT_FOUND',
];
export function exportErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : err instanceof ApiError ? err.code : undefined;
  return CODES.includes(code ?? '') ? `exports.errors.${code}` : 'common.saveError';
}
