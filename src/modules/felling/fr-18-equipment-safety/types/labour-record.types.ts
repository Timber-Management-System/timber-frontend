/**
 * Labour records (FR-18): who worked on a felling work order, for how long, doing what.
 * Approved hours are the input for wage calculation in FR-47; no pay amounts are stored here.
 * Field names are a proposal until the backend publishes its DTO in docs/api/.
 */
import type { RecordStatus, WorkflowRecord } from './workflow.types';

export const WORKER_ROLES = [
  'FELLER',
  'CHAINSAW_OPERATOR',
  'MACHINE_OPERATOR',
  'HELPER',
  'DRIVER',
  'SUPERVISOR',
  'OTHER',
] as const;
export type WorkerRole = (typeof WORKER_ROLES)[number];

export const ATTENDANCE_TYPES = ['PRESENT', 'HALF_DAY', 'ABSENT', 'LEAVE'] as const;
export type Attendance = (typeof ATTENDANCE_TYPES)[number];

/** Attendance types that record working hours. */
export const WORKING_ATTENDANCE: readonly Attendance[] = ['PRESENT', 'HALF_DAY'];

export interface LabourRecord extends WorkflowRecord {
  /** ISO date, YYYY-MM-DD. */
  workDate: string;
  workOrderRef: string;
  siteRef: string;
  siteName: string;
  workerName: string;
  /** Employee number; empty for casual workers without one. */
  workerId: string;
  workerRole: WorkerRole;
  attendance: Attendance;
  /** HH:mm; empty when absent or on leave. */
  startTime: string;
  endTime: string;
  /** Calculated from start/end time; 0 when absent or on leave. */
  hoursWorked: number;
  overtimeHours: number;
  task: string;
  notes: string;
}

export interface LabourRecordInput {
  workDate: string;
  workOrderRef: string;
  workerName: string;
  workerId: string;
  workerRole: WorkerRole;
  attendance: Attendance;
  startTime: string;
  endTime: string;
  overtimeHours: number;
  task: string;
  notes: string;
}

export interface LabourRecordFilters {
  search: string;
  status: RecordStatus | '';
  workerRole: WorkerRole | '';
  attendance: Attendance | '';
  siteRef: string;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_LABOUR_FILTERS: LabourRecordFilters = {
  search: '',
  status: '',
  workerRole: '',
  attendance: '',
  siteRef: '',
  dateFrom: '',
  dateTo: '',
};
