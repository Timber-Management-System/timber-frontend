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

export async function getMachines(): Promise<Machine[]> {
  return read().machines;
}

export async function getSessions(): Promise<MachineSession[]> {
  return read().sessions;
}

export async function getDowntime(): Promise<DowntimeRecord[]> {
  return read().downtime;
}

export async function startSession(
  input: SessionInput,
): Promise<MachineSession> {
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
  return session;
}

export async function stopSession(id: string): Promise<MachineSession> {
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
  return stopped;
}

export async function logDowntime(
  input: DowntimeInput,
): Promise<DowntimeRecord> {
  const errors = validateDowntime(input);
  if (hasErrors(errors)) throw new Error(firstMessage(errors));

  const store = read();
  const record: DowntimeRecord = { id: crypto.randomUUID(), ...input };
  write({ ...store, downtime: [record, ...store.downtime] });
  return record;
}

export function resetDemoData(): void {
  write(seed());
}

export async function addMachine(input: MachineInput): Promise<Machine> {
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
  return machine;
}