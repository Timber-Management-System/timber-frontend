export type MachineStatus = 'active' | 'under-maintenance';
export type SessionStatus = 'running' | 'completed';
export type DowntimeReason =
  | 'breakdown'
  | 'blade-change'
  | 'power-cut'
  | 'maintenance'
  | 'other';

export type Machine = {
  id: string;
  name: string;
  type: string;
  status: MachineStatus;
  hoursThisMonth: number;
};

export type MachineSession = {
  id: string;
  machineId: string;
  operator: string;
  orderId: string;
  startAt: string;
  endAt: string | null;
  status: SessionStatus;
};

export type DowntimeRecord = {
  id: string;
  machineId: string;
  reason: DowntimeReason;
  planned: boolean;
  startAt: string;
  endAt: string;
  notes: string;
};

export type DowntimeInput = Omit<DowntimeRecord, 'id'>;

export type SessionInput = {
  machineId: string;
  operator: string;
  orderId: string;
};

export type MachineInput = {
  name: string;
  type: string;
  status: MachineStatus;
};