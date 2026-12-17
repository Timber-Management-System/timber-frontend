/**
 * Backend calls for FR-18 labour records. Components never call fetch directly; they use these functions.
 * USE_MOCK is in ./config.ts; the backend shapes and their mapping are in ./backend-mappers.ts.
 * There is no delete (BR-09): records are voided with a reason instead.
 */
import { api } from '@/shared/lib/api-client';

import type { LabourRecord, LabourRecordInput } from '../types/labour-record.types';
import type { Fr18User } from '../types/user.types';
import { hoursBetween } from '../utils/time';

import { type BackendLabourRecord, labourRecordBody, toLabourRecord } from './backend-mappers';
import { mockDelay as delay, nextMockReference, USE_MOCK } from './config';
import { createMockStore, mockApprove, mockReturn, mockSubmit, mockVoid, requireStatus } from './mock-workflow';
import { rememberVersion, versionOf } from './versions';
import { mockWorkOrder, workOrderIdOf } from './work-orders.api';

const ENDPOINT = '/felling/labour-records';

/** Maps a backend answer and remembers its version for the next change. */
const received = (record: BackendLabourRecord) => toLabourRecord(rememberVersion(ENDPOINT, record));

/** POST /{id}/{step} with the version and, for return and void, the reason. */
async function step(id: string, name: string, reason?: string): Promise<LabourRecord> {
  const version = await versionOf(ENDPOINT, id);
  return received(await api.post<BackendLabourRecord>(`${ENDPOINT}/${id}/${name}`, { version, reason }));
}

// ---------------------------------------------------------------------------------------------
// Mock data (in memory, resets on page reload)
// ---------------------------------------------------------------------------------------------

function withDerived(record: LabourRecord): LabourRecord {
  const wo = mockWorkOrder(record.workOrderRef);
  return {
    ...record,
    workOrderRef: wo.reference,
    siteRef: wo.siteRef,
    siteName: wo.siteName,
    hoursWorked: hoursBetween(record.startTime, record.endTime) ?? 0,
  };
}

function mockRecord(
  n: number,
  workDate: string,
  workOrderRef: string,
  partial: Pick<LabourRecord, 'workerName' | 'workerId' | 'workerRole' | 'attendance' | 'status'> &
    Partial<LabourRecord>,
): LabourRecord {
  return withDerived({
    id: String(n),
    reference: `LAB-${String(n).padStart(4, '0')}`,
    workDate,
    workOrderRef,
    siteRef: '',
    siteName: '',
    startTime: '',
    endTime: '',
    hoursWorked: 0,
    overtimeHours: 0,
    task: '',
    notes: '',
    recordedBy: 'Nimal Perera',
    createdAt: `${workDate}T17:30:00Z`,
    updatedAt: `${workDate}T17:30:00Z`,
    ...partial,
  });
}

const mockStore = createMockStore<LabourRecord>([
  mockRecord(1, '2026-11-18', 'WO-2026-038', {
    workerName: 'Sunil Bandara',
    workerId: 'EMP-0112',
    workerRole: 'CHAINSAW_OPERATOR',
    attendance: 'PRESENT',
    startTime: '07:00',
    endTime: '15:30',
    task: 'Felling, compartment B',
    status: 'APPROVED',
    approvedBy: 'Nimal Perera',
    approvedAt: '2026-11-19T08:15:00Z',
  }),
  mockRecord(2, '2026-11-18', 'WO-2026-038', {
    workerName: 'Kamal Silva',
    workerId: 'EMP-0087',
    workerRole: 'MACHINE_OPERATOR',
    attendance: 'PRESENT',
    startTime: '08:00',
    endTime: '16:00',
    overtimeHours: 1.5,
    task: 'Skidding logs to landing 1',
    status: 'APPROVED',
    approvedBy: 'Nimal Perera',
    approvedAt: '2026-11-19T08:16:00Z',
  }),
  mockRecord(3, '2026-11-21', 'WO-2026-041', {
    workerName: 'Ruwan Kumara',
    workerId: 'EMP-0131',
    workerRole: 'FELLER',
    attendance: 'PRESENT',
    startTime: '06:30',
    endTime: '14:00',
    task: 'Felling marked trees T-201 to T-214',
    status: 'SUBMITTED',
    submittedAt: '2026-11-21T17:50:00Z',
  }),
  mockRecord(4, '2026-11-21', 'WO-2026-041', {
    workerName: 'Lahiru Wijesinghe',
    workerId: '',
    workerRole: 'HELPER',
    attendance: 'HALF_DAY',
    startTime: '06:30',
    endTime: '10:30',
    task: 'Clearing undergrowth',
    notes: 'Casual worker; no employee number yet.',
    status: 'SUBMITTED',
    submittedAt: '2026-11-21T17:52:00Z',
  }),
  mockRecord(5, '2026-11-22', 'WO-2026-041', {
    workerName: 'Pradeep Jayasinghe',
    workerId: 'EMP-0099',
    workerRole: 'MACHINE_OPERATOR',
    attendance: 'ABSENT',
    notes: 'Did not report; no message received.',
    status: 'DRAFT',
    returnNote: 'Please confirm whether this was sick leave.',
  }),
  mockRecord(6, '2026-11-24', 'WO-2026-044', {
    workerName: 'Chaminda Rathnayake',
    workerId: 'EMP-0140',
    workerRole: 'DRIVER',
    attendance: 'LEAVE',
    status: 'VOID',
    voidReason: 'Entered against the wrong work order.',
    voidedBy: 'Nimal Perera',
  }),
  mockRecord(7, '2026-11-26', 'WO-2026-047', {
    workerName: 'Asanka Fernando',
    workerId: 'EMP-0076',
    workerRole: 'DRIVER',
    attendance: 'PRESENT',
    startTime: '05:45',
    endTime: '13:30',
    overtimeHours: 2,
    task: 'Hauling logs to the yard',
    status: 'DRAFT',
  }),
]);

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

export async function listLabourRecords(): Promise<LabourRecord[]> {
  if (USE_MOCK) {
    await delay();
    return mockStore.all();
  }
  const rows = await api.list<BackendLabourRecord>(ENDPOINT, { sort: 'workDate,desc' });
  return rows.map(received);
}

/** New records start as DRAFT. */
export async function createLabourRecord(input: LabourRecordInput, user: Fr18User): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    const now = new Date().toISOString();
    const { id, reference } = nextMockReference(mockStore.all(), 'LAB');
    return mockStore.add(
      withDerived({
        ...input,
        id,
        reference,
        siteRef: '',
        siteName: '',
        hoursWorked: 0,
        status: 'DRAFT',
        recordedBy: user.name,
        createdAt: now,
        updatedAt: now,
      }),
    );
  }
  const workOrderId = await workOrderIdOf(input.workOrderRef);
  return received(await api.post<BackendLabourRecord>(ENDPOINT, labourRecordBody(input, workOrderId)));
}

/** Updates the details; the status is kept. */
export async function updateLabourRecord(id: string, input: LabourRecordInput, user: Fr18User): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => {
      requireStatus(r, ['DRAFT', 'SUBMITTED']);
      return withDerived({ ...r, ...input, lastEditedBy: user.name });
    });
  }
  const [workOrderId, version] = await Promise.all([workOrderIdOf(input.workOrderRef), versionOf(ENDPOINT, id)]);
  return received(
    await api.put<BackendLabourRecord>(`${ENDPOINT}/${id}`, labourRecordBody(input, workOrderId, version)),
  );
}

export async function submitLabourRecord(id: string): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, mockSubmit);
  }
  return step(id, 'submit');
}

export async function approveLabourRecord(id: string, user: Fr18User): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockApprove(r, user));
  }
  return step(id, 'approve');
}

export async function returnLabourRecord(id: string, note: string, user: Fr18User): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockReturn(r, note, user));
  }
  return step(id, 'return', note);
}

export async function voidLabourRecord(id: string, reason: string, user: Fr18User): Promise<LabourRecord> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockVoid(r, reason, user));
  }
  return step(id, 'void', reason);
}
