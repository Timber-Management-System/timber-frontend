/**
 * Backend calls for FR-18 equipment usage. Components never call fetch directly; they use these functions.
 *
 * USE_MOCK is in ./config.ts; the backend shapes and their mapping are in ./backend-mappers.ts.
 * There is no delete (BR-09): records are voided with a reason instead.
 */
import { api } from '@/shared/lib/api-client';

import type { EquipmentUsage, EquipmentUsageInput } from '../types/equipment-usage.types';
import type { Fr18User } from '../types/user.types';
import { hoursBetween } from '../utils/time';

import { type BackendEquipmentUsage, equipmentUsageBody, toEquipmentUsage } from './backend-mappers';
import { mockDelay as delay, nextMockReference, USE_MOCK } from './config';
import { createMockStore, mockApprove, mockReturn, mockSubmit, mockVoid, requireStatus } from './mock-workflow';
import { rememberVersion, versionOf } from './versions';
import { MOCK_WORK_ORDERS, mockWorkOrder, workOrderIdOf } from './work-orders.api';

const ENDPOINT = '/felling/equipment-usage';

/** Maps a backend answer and remembers its version for the next change. */
const received = (record: BackendEquipmentUsage) => toEquipmentUsage(rememberVersion(ENDPOINT, record));

/** POST /{id}/{step} with the version and, for return and void, the reason. */
async function step(id: string, name: string, reason?: string): Promise<EquipmentUsage> {
  const version = await versionOf(ENDPOINT, id);
  return received(await api.post<BackendEquipmentUsage>(`${ENDPOINT}/${id}/${name}`, { version, reason }));
}

// ---------------------------------------------------------------------------------------------
// Mock data (in memory, resets on page reload)
// ---------------------------------------------------------------------------------------------

function mockRecord(
  n: number,
  usageDate: string,
  workOrderRef: string,
  partial: Pick<
    EquipmentUsage,
    'equipmentType' | 'equipmentCode' | 'operatorName' | 'startTime' | 'endTime' | 'fuelLitres' | 'condition' | 'status'
  > &
    Partial<EquipmentUsage>,
): EquipmentUsage {
  const wo = mockWorkOrder(workOrderRef);
  return {
    id: String(n),
    reference: `EQU-${String(n).padStart(4, '0')}`,
    usageDate,
    workOrderRef: wo.reference,
    siteRef: wo.siteRef,
    siteName: wo.siteName,
    hoursUsed: hoursBetween(partial.startTime, partial.endTime) ?? 0,
    notes: '',
    recordedBy: 'Nimal Perera',
    createdAt: `${usageDate}T17:30:00Z`,
    updatedAt: `${usageDate}T17:30:00Z`,
    ...partial,
  };
}

const mockStore = createMockStore<EquipmentUsage>([
  mockRecord(1, '2026-11-18', 'WO-2026-038', {
    equipmentType: 'CHAINSAW',
    equipmentCode: 'CS-014',
    operatorName: 'Sunil Bandara',
    startTime: '07:00',
    endTime: '15:30',
    fuelLitres: 9.5,
    condition: 'GOOD',
    status: 'APPROVED',
    approvedBy: 'Nimal Perera',
    approvedAt: '2026-11-19T08:10:00Z',
  }),
  mockRecord(2, '2026-11-18', 'WO-2026-038', {
    equipmentType: 'SKIDDER',
    equipmentCode: 'SK-02',
    operatorName: 'Kamal Silva',
    startTime: '08:00',
    endTime: '16:00',
    fuelLitres: 64,
    condition: 'NEEDS_SERVICE',
    notes: 'Hydraulic hose leaking slightly; booked for service.',
    status: 'APPROVED',
    approvedBy: 'Nimal Perera',
    approvedAt: '2026-11-19T08:12:00Z',
  }),
  mockRecord(3, '2026-11-21', 'WO-2026-041', {
    equipmentType: 'CHAINSAW',
    equipmentCode: 'CS-009',
    operatorName: 'Ruwan Kumara',
    startTime: '06:30',
    endTime: '14:00',
    fuelLitres: 8,
    condition: 'GOOD',
    status: 'SUBMITTED',
    submittedAt: '2026-11-21T17:45:00Z',
  }),
  mockRecord(4, '2026-11-22', 'WO-2026-041', {
    equipmentType: 'LOADER',
    equipmentCode: 'LD-01',
    operatorName: 'Pradeep Jayasinghe',
    startTime: '09:00',
    endTime: '12:15',
    fuelLitres: 21,
    condition: 'BREAKDOWN',
    notes: 'Starter motor failed at landing 2. Machine left on site.',
    status: 'SUBMITTED',
    submittedAt: '2026-11-22T13:00:00Z',
  }),
  mockRecord(5, '2026-11-24', 'WO-2026-044', {
    equipmentType: 'TRACTOR',
    equipmentCode: 'TR-05',
    operatorName: 'Chaminda Rathnayake',
    startTime: '07:30',
    endTime: '15:00',
    fuelLitres: 30,
    condition: 'GOOD',
    status: 'DRAFT',
  }),
  mockRecord(6, '2026-11-24', 'WO-2026-044', {
    equipmentType: 'WINCH',
    equipmentCode: 'WN-03',
    operatorName: 'Sunil Bandara',
    startTime: '10:00',
    endTime: '11:00',
    fuelLitres: null,
    condition: 'GOOD',
    status: 'VOID',
    voidReason: 'Duplicate of a paper entry already recorded.',
    voidedBy: 'Nimal Perera',
  }),
  mockRecord(7, '2026-11-26', 'WO-2026-047', {
    equipmentType: 'TRUCK',
    equipmentCode: 'WP LH-4521',
    operatorName: 'Asanka Fernando',
    startTime: '05:45',
    endTime: '13:30',
    fuelLitres: 48.5,
    condition: 'GOOD',
    status: 'DRAFT',
  }),
]);

function applyInput(base: EquipmentUsage, input: EquipmentUsageInput): EquipmentUsage {
  const wo = MOCK_WORK_ORDERS.find((w) => w.reference === input.workOrderRef);
  return {
    ...base,
    ...input,
    siteRef: wo?.siteRef ?? base.siteRef,
    siteName: wo?.siteName ?? base.siteName,
    hoursUsed: hoursBetween(input.startTime, input.endTime) ?? 0,
  };
}

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

export async function listEquipmentUsage(): Promise<EquipmentUsage[]> {
  if (USE_MOCK) {
    await delay();
    return mockStore.all();
  }
  const rows = await api.list<BackendEquipmentUsage>(ENDPOINT, { sort: 'usedOn,desc' });
  return rows.map(received);
}

export async function createEquipmentUsage(
  input: EquipmentUsageInput,
  options: { submit: boolean; user: Fr18User },
): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    const now = new Date().toISOString();
    const { id, reference } = nextMockReference(mockStore.all(), 'EQU');
    const record = applyInput(
      {
        id,
        reference,
        siteRef: '',
        siteName: '',
        status: options.submit ? 'SUBMITTED' : 'DRAFT',
        recordedBy: options.user.name,
        createdAt: now,
        updatedAt: now,
        submittedAt: options.submit ? now : undefined,
      } as EquipmentUsage,
      input,
    );
    return mockStore.add(record);
  }
  const workOrderId = await workOrderIdOf(input.workOrderRef);
  return received(
    await api.post<BackendEquipmentUsage>(ENDPOINT, equipmentUsageBody(input, workOrderId, options.submit)),
  );
}

export async function updateEquipmentUsage(
  id: string,
  input: EquipmentUsageInput,
  options: { submit: boolean; user: Fr18User },
): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => {
      requireStatus(r, ['DRAFT', 'SUBMITTED']);
      const submit = options.submit && r.status === 'DRAFT';
      return {
        ...applyInput(r, input),
        lastEditedBy: options.user.name,
        status: submit ? 'SUBMITTED' : r.status,
        submittedAt: submit ? new Date().toISOString() : r.submittedAt,
      };
    });
  }
  const [workOrderId, version] = await Promise.all([workOrderIdOf(input.workOrderRef), versionOf(ENDPOINT, id)]);
  const body = equipmentUsageBody(input, workOrderId, options.submit, version);
  return received(await api.put<BackendEquipmentUsage>(`${ENDPOINT}/${id}`, body));
}

export async function submitEquipmentUsage(id: string): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, mockSubmit);
  }
  return step(id, 'submit');
}

export async function approveEquipmentUsage(id: string, user: Fr18User): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockApprove(r, user));
  }
  return step(id, 'approve');
}

export async function returnEquipmentUsage(id: string, note: string, user: Fr18User): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockReturn(r, note, user));
  }
  return step(id, 'return', note);
}

export async function voidEquipmentUsage(id: string, reason: string, user: Fr18User): Promise<EquipmentUsage> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (r) => mockVoid(r, reason, user));
  }
  return step(id, 'void', reason);
}
