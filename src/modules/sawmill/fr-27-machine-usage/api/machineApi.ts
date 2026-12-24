import { getOrders } from '@/modules/sawmill/fr-25-processing-orders';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';

import type {
  DowntimeInput,
  DowntimeRecord,
  Machine,
  MachineInput,
  MachineSession,
  SessionInput,
} from '../types';


import {
  firstMessage,
  hasErrors,
  validateDowntime,
  validateSession,
} from '../schemas/validate';

// v2: sessions use the FR-25 orders and their operators.
const KEY = 'fr27-machine-usage-v2';

type Store = {
  machines: Machine[];
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
};

function at(dayOffset: number, hh: number, mm: number = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}

function seed(): Store {
  return {
    machines: [
      { id: 'M-01', name: 'Band Saw 1', type: 'Band saw', status: 'active', hoursThisMonth: 124.5 },
      { id: 'M-02', name: 'Re-saw 1', type: 'Re-saw', status: 'active', hoursThisMonth: 98.0 },
      { id: 'M-03', name: 'Edger 1', type: 'Edger', status: 'active', hoursThisMonth: 76.5 },
      { id: 'M-04', name: 'Crosscut 1', type: 'Crosscut', status: 'under-maintenance', hoursThisMonth: 0 },
    ],
    sessions: [
      { id: 's1', machineId: 'M-01', operator: 'A. Perera', orderId: 'PO-2026-0042', startAt: at(0, 8), endAt: at(0, 12), status: 'completed' },
      { id: 's2', machineId: 'M-03', operator: 'A. Perera', orderId: 'PO-2026-0042', startAt: at(0, 8, 30), endAt: null, status: 'running' },
      { id: 's3', machineId: 'M-02', operator: 'S. Fernando', orderId: 'PO-2026-0041', startAt: at(0, 9), endAt: at(0, 11), status: 'completed' },
    ],
    downtime: [
      { id: 'd1', machineId: 'M-01', reason: 'breakdown', planned: false, startAt: at(0, 10), endAt: at(0, 10, 30), notes: '' },
      { id: 'd2', machineId: 'M-01', reason: 'breakdown', planned: false, startAt: at(-1, 10), endAt: at(-1, 10, 30), notes: '' },
      { id: 'd3', machineId: 'M-01', reason: 'blade-change', planned: true, startAt: at(-1, 14), endAt: at(-1, 14, 18), notes: '' },
      { id: 'd4', machineId: 'M-01', reason: 'power-cut', planned: false, startAt: at(-1, 15), endAt: at(-1, 16), notes: '' },
    ],
  };
}

function write(s: Store): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

function read(): Store {
  if (typeof window === 'undefined') return seed();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // fall through and use the sample data
  }
  const fresh = seed();
  write(fresh);
  return fresh;
}

const FLOOR = '/sawmill/machine-usage/floor';

/** What GET /sawmill/machine-usage/floor answers. */
type FloorDto = {
  machines: { id: number; name: string; type: string | null; status: Machine['status']; hoursThisMonth: number }[];
  sessions: {
    id: number;
    machineId: number;
    operator: string | null;
    orderNo: string | null;
    startAt: string;
    endAt: string | null;
  }[];
  downtime: {
    id: number;
    machineId: number;
    reason: DowntimeRecord['reason'] | null;
    planned: boolean;
    startAt: string;
    endAt: string | null;
    notes: string | null;
  }[];
  operators: string[];
  orders: string[];
};

export type MachineData = {
  machines: Machine[];
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
  /** Choices for a new session. */
  operators: string[];
  orders: string[];
};

function fromFloor(f: FloorDto): MachineData {
  return {
    machines: f.machines.map((m) => ({ ...m, id: String(m.id), type: m.type ?? '' })),
    sessions: f.sessions.map((s) => ({
      id: String(s.id),
      machineId: String(s.machineId),
      operator: s.operator ?? '',
      orderId: s.orderNo ?? '',
      startAt: s.startAt,
      endAt: s.endAt,
      status: s.endAt ? 'completed' : 'running',
    })),
    downtime: f.downtime.map((d) => ({
      id: String(d.id),
      machineId: String(d.machineId),
      reason: d.reason ?? 'other',
      planned: d.planned,
      startAt: d.startAt,
      endAt: d.endAt ?? d.startAt,
      notes: d.notes ?? '',
    })),
    operators: f.operators,
    orders: f.orders,
  };
}

/** Sample choices: the people and the unfinished work of the FR-25 sample orders. */
function mockData(): MachineData {
  const store = read();
  const orders = getOrders();
  return {
    ...store,
    operators: [...new Set([...orders.map((o) => o.operator), ...store.sessions.map((s) => s.operator)].filter(Boolean))].sort(),
    orders: orders
      .filter((o) => o.status === 'In progress' || o.status === 'Not Started')
      .map((o) => o.id)
      .sort()
      .reverse(),
  };
}

export async function getMachineData(): Promise<MachineData> {
  return USE_MOCK_API ? mockData() : fromFloor(await api.get<FloorDto>(FLOOR));
}

export async function getMachines(): Promise<Machine[]> {
  return (await getMachineData()).machines;
}

export async function startSession(
  input: SessionInput,
): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${FLOOR}/sessions`, {
      machineId: Number(input.machineId),
      operator: input.operator,
      orderNo: input.orderId,
    });
    return;
  }
  const store = read();
  const errors = validateSession(input, store.machines, store.sessions);
  if (hasErrors(errors)) throw new Error(firstMessage(errors));

  const session: MachineSession = {
    id: crypto.randomUUID(),
    ...input,
    startAt: new Date().toISOString(),
    endAt: null,
    status: 'running',
  };
  write({ ...store, sessions: [session, ...store.sessions] });
}

export async function stopSession(id: string): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${FLOOR}/sessions/${id}/stop`, {});
    return;
  }
  const store = read();
  const found = store.sessions.find((s: MachineSession) => s.id === id);
  if (!found) throw new Error('machines.error.sessionNotFound');

  const stopped: MachineSession = {
    ...found,
    endAt: new Date().toISOString(),
    status: 'completed',
  };
  write({
    ...store,
    sessions: store.sessions.map((s: MachineSession) =>
      s.id === id ? stopped : s,
    ),
  });
}

export async function logDowntime(
  input: DowntimeInput,
): Promise<void> {
  const errors = validateDowntime(input);
  if (hasErrors(errors)) throw new Error(firstMessage(errors));
  if (!USE_MOCK_API) {
    await api.post(`${FLOOR}/downtime`, {
      ...input,
      machineId: Number(input.machineId),
      startAt: new Date(input.startAt).toISOString(),
      endAt: new Date(input.endAt).toISOString(),
    });
    return;
  }

  const store = read();
  const record: DowntimeRecord = { id: crypto.randomUUID(), ...input };
  write({ ...store, downtime: [record, ...store.downtime] });
}

export function resetDemoData(): void {
  write(seed());
}

export async function addMachine(input: MachineInput): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${FLOOR}/machines`, input);
    return;
  }
  const store = read();
  const name = input.name.trim();
  if (!name) throw new Error('machines.error.nameRequired');
  if (
    store.machines.some(
      (m: Machine) => m.name.toLowerCase() === name.toLowerCase(),
    )
  ) {
    throw new Error('machines.error.duplicate');
  }

  const machine: Machine = {
    id: `M-${String(store.machines.length + 1).padStart(2, '0')}`,
    name,
    type: input.type.trim() || 'Other',
    status: input.status,
    hoursThisMonth: 0,
  };
  write({ ...store, machines: [...store.machines, machine] });
}