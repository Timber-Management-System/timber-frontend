import type {
  DowntimeInput,
  Machine,
  MachineSession,
  SessionInput,
} from '../types';

/** Messages are i18n keys (WR-08); the screens translate them. */
export type FormErrors = {
  banner?: string;
  fields: Record<string, string>;
};

export function hasErrors(e: FormErrors): boolean {
  return !!e.banner || Object.keys(e.fields).length > 0;
}

export function firstMessage(e: FormErrors): string {
  return e.banner ?? Object.values(e.fields)[0] ?? 'machines.error.checkForm';
}

export function validateSession(
  input: SessionInput,
  machines: Machine[],
  sessions: MachineSession[],
): FormErrors {
  const fields: Record<string, string> = {};
  const machine = machines.find((m: Machine) => m.id === input.machineId);

  if (!input.machineId || !machine) {
    fields.machineId = 'machines.error.machineRequired';
  } else if (machine.status === 'under-maintenance') {
    fields.machineId = 'machines.error.underMaintenance';
  } else if (
    sessions.some(
      (s: MachineSession) =>
        s.machineId === input.machineId && s.status === 'running',
    )
  ) {
    fields.machineId = 'machines.error.alreadyRunning';
  }

  if (!input.operator.trim()) fields.operator = 'machines.error.operatorRequired';
  if (!input.orderId.trim()) fields.orderId = 'machines.error.orderRequired';

  return { fields };
}

export function validateDowntime(input: DowntimeInput): FormErrors {
  const fields: Record<string, string> = {};
  let banner: string | undefined;

  if (!input.machineId) fields.machineId = 'machines.error.machineRequired';
  if (!input.reason) fields.reason = 'machines.error.reasonRequired';
  if (!input.startAt) fields.startAt = 'machines.error.startRequired';
  if (!input.endAt) fields.endAt = 'machines.error.endRequired';

  if (
    input.startAt &&
    input.endAt &&
    new Date(input.endAt).getTime() <= new Date(input.startAt).getTime()
  ) {
    fields.endAt = 'machines.error.endBeforeStart';
    banner = 'machines.error.endBeforeStart';
  }

  return { banner, fields };
}