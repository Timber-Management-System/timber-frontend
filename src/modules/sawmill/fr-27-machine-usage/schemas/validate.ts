import type {
  DowntimeInput,
  Machine,
  MachineSession,
  SessionInput,
} from '../types';

export type FormErrors = {
  banner?: string;
  fields: Record<string, string>;
};

export function hasErrors(e: FormErrors): boolean {
  return !!e.banner || Object.keys(e.fields).length > 0;
}

export function firstMessage(e: FormErrors): string {
  return e.banner ?? Object.values(e.fields)[0] ?? 'Check the form.';
}

export function validateSession(
  input: SessionInput,
  machines: Machine[],
  sessions: MachineSession[],
): FormErrors {
  const fields: Record<string, string> = {};
  const machine = machines.find((m: Machine) => m.id === input.machineId);

  if (!input.machineId || !machine) {
    fields.machineId = 'Select a machine.';
  } else if (machine.status === 'under-maintenance') {
    fields.machineId = 'This machine is under maintenance.';
  } else if (
    sessions.some(
      (s: MachineSession) =>
        s.machineId === input.machineId && s.status === 'running',
    )
  ) {
    fields.machineId = 'This machine already has a running session.';
  }

  if (!input.operator.trim()) fields.operator = 'Select an operator.';
  if (!input.orderId.trim()) fields.orderId = 'Select the production order.';

  return { fields };
}

export function validateDowntime(input: DowntimeInput): FormErrors {
  const fields: Record<string, string> = {};
  let banner: string | undefined;

  if (!input.machineId) fields.machineId = 'Select a machine.';
  if (!input.reason) fields.reason = 'Select a reason.';
  if (!input.startAt) fields.startAt = 'Enter the start time.';
  if (!input.endAt) fields.endAt = 'Enter the end time.';

  if (
    input.startAt &&
    input.endAt &&
    new Date(input.endAt).getTime() <= new Date(input.startAt).getTime()
  ) {
    fields.endAt = 'End time must be after start time.';
    banner = 'End time must be after start time.';
  }

  return { banner, fields };
}