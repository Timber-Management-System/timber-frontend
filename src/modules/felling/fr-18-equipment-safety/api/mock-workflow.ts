/**
 * Mock-only: the approval workflow steps on an in-memory record (equipment usage, labour records).
 * Mirrors what the backend is expected to enforce. Not used when USE_MOCK is off.
 */
import type { Fr18User } from '../types/roles.types';
import type { RecordStatus, WorkflowRecord } from '../types/workflow.types';

export function requireStatus(record: WorkflowRecord, allowed: RecordStatus[]) {
  if (!allowed.includes(record.status)) {
    throw new Error(`Action not allowed while ${record.reference} is ${record.status}`);
  }
}

export function mockSubmit<T extends WorkflowRecord>(record: T): T {
  requireStatus(record, ['DRAFT']);
  return { ...record, status: 'SUBMITTED', submittedAt: new Date().toISOString(), returnNote: undefined };
}

export function mockApprove<T extends WorkflowRecord>(record: T, user: Fr18User): T {
  requireStatus(record, ['SUBMITTED']);
  return { ...record, status: 'APPROVED', approvedBy: user.name, approvedAt: new Date().toISOString() };
}

export function mockReturn<T extends WorkflowRecord>(record: T, note: string): T {
  requireStatus(record, ['SUBMITTED']);
  return { ...record, status: 'DRAFT', returnNote: note };
}

export function mockVoid<T extends WorkflowRecord>(record: T, reason: string, user: Fr18User): T {
  requireStatus(record, ['DRAFT', 'SUBMITTED']);
  return { ...record, status: 'VOID', voidReason: reason, voidedBy: user.name };
}

/** Small in-memory table with an update helper that stamps updatedAt. */
export function createMockStore<T extends { id: string; reference: string; updatedAt: string }>(initial: T[]) {
  let rows = initial;
  return {
    all: () => [...rows],
    add(row: T) {
      rows = [row, ...rows];
      return row;
    },
    update(id: string, change: (row: T) => T): T {
      const current = rows.find((r) => r.id === id);
      if (!current) throw new Error(`Record ${id} not found`);
      const updated = { ...change(current), updatedAt: new Date().toISOString() };
      rows = rows.map((r) => (r.id === id ? updated : r));
      return updated;
    },
  };
}
