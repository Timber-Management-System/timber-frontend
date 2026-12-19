/**
 * FR-18: the backend's record shapes and how they map to the types the screens use.
 * Pure functions with relative imports only, so `npm test` can load them without the app's path aliases.
 *
 * Backend: /api/v1/felling/equipment-usage, /labour-records, /safety-incidents (timber-backend FR-18 README)
 * and /felling/work-orders (FR-15). Dates are ISO dates, times HH:mm:ss, instants ISO-8601 UTC.
 */
import type {
  EquipmentCondition,
  EquipmentType,
  EquipmentUsage,
  EquipmentUsageInput,
} from '../types/equipment-usage.types';
import type { Attendance, LabourRecord, LabourRecordInput, WorkerRole } from '../types/labour-record.types';
import type {
  IncidentSeverity,
  IncidentStatus,
  IncidentStatusChange,
  IncidentType,
  SafetyIncident,
  SafetyIncidentInput,
} from '../types/safety-incident.types';
import type { RecordStatus, WorkOrderOption } from '../types/workflow.types';

// ---------------------------------------------------------------------------------------------
// Backend shapes
// ---------------------------------------------------------------------------------------------

/** Display names the backend adds to every FR-18 record. */
export interface BackendRecordNames {
  workOrderNo?: string;
  siteCode?: string;
  siteName?: string;
  recordedBy?: string;
  editedBy?: string;
  approvedBy?: string;
  voidedBy?: string;
}

interface BackendWorkflowFields {
  id: number;
  workOrderId: number;
  version: number;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
  status: RecordStatus;
  submittedAt?: string;
  returnNote?: string;
  voidReason?: string;
  approvedAt?: string;
  names?: BackendRecordNames;
}

export interface BackendEquipmentUsage extends BackendWorkflowFields {
  equipment?: string;
  hours?: number;
  fuelLitres?: number;
  usedOn: string;
  equipmentType?: EquipmentType;
  equipmentCode?: string;
  operatorName?: string;
  startTime?: string;
  endTime?: string;
  condition?: EquipmentCondition;
}

export interface BackendLabourRecord extends BackendWorkflowFields {
  workerId?: number;
  workDate: string;
  hours?: number;
  overtimeHours?: number;
  task?: string;
  workerCode?: string;
  workerName?: string;
  role?: WorkerRole;
  attendance?: Attendance;
  startTime?: string;
  endTime?: string;
}

export interface BackendIncidentHistory {
  action: string;
  by?: string;
  at: string;
  note?: string;
}

export interface BackendSafetyIncident {
  id: number;
  incidentNo?: string;
  workOrderId?: number;
  occurredAt: string;
  type: IncidentType;
  severity: IncidentSeverity;
  description: string;
  injuredCount?: number;
  status: IncidentStatus;
  version: number;
  createdAt: string;
  updatedAt?: string;
  location?: string;
  peopleInvolved?: string;
  equipmentInvolved?: string;
  immediateAction?: string;
  correctiveAction?: string;
  resolution?: string;
  names?: BackendRecordNames;
  history?: BackendIncidentHistory[];
}

/** One FR-15 work order, as GET /felling/work-orders lists it (only the fields FR-18 reads). */
export interface BackendWorkOrder {
  id: string;
  workOrderId: string;
  siteLotId?: string;
  siteLot?: string;
  status: string;
}

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------

/** Work orders that still take field records (the backend refuses others with WORK_ORDER_CLOSED). */
export const OPEN_WORK_ORDER_STATUSES: readonly string[] = ['PLANNED', 'IN_PROGRESS'];

/** Sri Lanka has no daylight saving: company time is always UTC+05:30. */
const COMPANY_OFFSET = '+05:30';
const COMPANY_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** 'EQU', 12 → 'EQU-0012'. Equipment and labour rows have no number of their own, so the id is shown. */
export function referenceOf(prefix: string, id: number | string): string {
  return `${prefix}-${String(id).padStart(4, '0')}`;
}

/** '07:00:00' → '07:00'; missing → ''. */
export function hhmm(time: string | undefined | null): string {
  return time ? time.slice(0, 5) : '';
}

/** '' → null, so optional backend fields are left out instead of saved as empty text. */
function orNull(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** Incident date + time typed on site (company time) → the instant the backend stores. */
export function occurredAt(date: string, time: string): string {
  return new Date(`${date}T${time || '00:00'}:00${COMPANY_OFFSET}`).toISOString();
}

/** An instant → its company-time date (YYYY-MM-DD) and time (HH:mm). */
export function companyDateTime(instant: string): { date: string; time: string } {
  const local = new Date(new Date(instant).getTime() + COMPANY_OFFSET_MS).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

function siteOf(names: BackendRecordNames | undefined) {
  return {
    workOrderRef: names?.workOrderNo ?? '',
    siteRef: names?.siteCode ?? '',
    siteName: names?.siteName ?? '',
  };
}

function workflowOf(b: BackendWorkflowFields, prefix: string) {
  return {
    id: String(b.id),
    reference: referenceOf(prefix, b.id),
    status: b.status,
    recordedBy: b.names?.recordedBy ?? '',
    lastEditedBy: b.names?.editedBy,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt ?? b.createdAt,
    submittedAt: b.submittedAt,
    approvedBy: b.names?.approvedBy,
    approvedAt: b.approvedAt,
    returnNote: b.returnNote,
    voidReason: b.voidReason,
    voidedBy: b.names?.voidedBy,
  };
}

// ---------------------------------------------------------------------------------------------
// Backend → screen
// ---------------------------------------------------------------------------------------------

export function toEquipmentUsage(b: BackendEquipmentUsage): EquipmentUsage {
  return {
    ...workflowOf(b, 'EQU'),
    ...siteOf(b.names),
    usageDate: b.usedOn,
    equipmentType: b.equipmentType ?? 'OTHER',
    equipmentCode: b.equipmentCode ?? b.equipment ?? '',
    operatorName: b.operatorName ?? '',
    startTime: hhmm(b.startTime),
    endTime: hhmm(b.endTime),
    hoursUsed: Number(b.hours ?? 0),
    fuelLitres: b.fuelLitres == null ? null : Number(b.fuelLitres),
    condition: b.condition ?? 'GOOD',
    notes: b.notes ?? '',
  };
}

export function toLabourRecord(b: BackendLabourRecord): LabourRecord {
  return {
    ...workflowOf(b, 'LAB'),
    ...siteOf(b.names),
    workDate: b.workDate,
    workerName: b.workerName ?? '',
    workerId: b.workerCode ?? '',
    workerRole: b.role ?? 'OTHER',
    attendance: b.attendance ?? 'PRESENT',
    startTime: hhmm(b.startTime),
    endTime: hhmm(b.endTime),
    hoursWorked: Number(b.hours ?? 0),
    overtimeHours: Number(b.overtimeHours ?? 0),
    task: b.task ?? '',
    notes: b.notes ?? '',
  };
}

/** History event action → the status it moved the incident to. Plain notes (NOTE) are not status steps. */
const ACTION_STATUS: Record<string, IncidentStatus> = {
  REPORTED: 'REPORTED',
  INVESTIGATE: 'UNDER_INVESTIGATION',
  REQUIRE_ACTION: 'ACTION_REQUIRED',
  RESOLVE: 'RESOLVED',
  CLOSE: 'CLOSED',
};

export function toIncidentHistory(events: BackendIncidentHistory[] | undefined): IncidentStatusChange[] {
  return (events ?? []).flatMap((e) => {
    const status = ACTION_STATUS[e.action];
    return status ? [{ status, by: e.by ?? '', at: e.at, note: e.note ?? '' }] : [];
  });
}

export function toSafetyIncident(b: BackendSafetyIncident): SafetyIncident {
  const when = companyDateTime(b.occurredAt);
  return {
    id: String(b.id),
    reference: b.incidentNo ?? referenceOf('INC', b.id),
    incidentDate: when.date,
    incidentTime: when.time,
    ...siteOf(b.names),
    location: b.location ?? '',
    incidentType: b.type,
    severity: b.severity,
    peopleInvolved: b.peopleInvolved ?? '',
    injuredCount: b.injuredCount ?? 0,
    equipmentInvolved: b.equipmentInvolved ?? '',
    description: b.description,
    immediateAction: b.immediateAction ?? '',
    status: b.status,
    correctiveAction: b.correctiveAction,
    resolution: b.resolution,
    reportedBy: b.names?.recordedBy ?? '',
    createdAt: b.createdAt,
    updatedAt: b.updatedAt ?? b.createdAt,
    history: toIncidentHistory(b.history),
  };
}

export function toWorkOrderOption(w: BackendWorkOrder): WorkOrderOption {
  return { id: w.id, reference: w.workOrderId, siteRef: w.siteLotId ?? '', siteName: w.siteLot ?? '' };
}

// ---------------------------------------------------------------------------------------------
// Screen → backend
// ---------------------------------------------------------------------------------------------

/** POST / PUT body for an equipment usage record. Hours are worked out by the backend from the times. */
export function equipmentUsageBody(input: EquipmentUsageInput, workOrderId: number, submit: boolean, version?: number) {
  return {
    workOrderId,
    usedOn: input.usageDate,
    equipmentType: input.equipmentType,
    equipmentCode: input.equipmentCode.trim(),
    operatorName: orNull(input.operatorName),
    startTime: input.startTime,
    endTime: input.endTime,
    fuelLitres: input.fuelLitres,
    condition: input.condition,
    notes: orNull(input.notes),
    submit,
    version,
  };
}

/**
 * POST / PUT body for a labour record. The employee number goes as workerCode (the backend finds the worker);
 * a casual worker without one is saved by name.
 */
export function labourRecordBody(input: LabourRecordInput, workOrderId: number, version?: number) {
  const working = input.attendance === 'PRESENT' || input.attendance === 'HALF_DAY';
  return {
    workOrderId,
    workDate: input.workDate,
    workerCode: orNull(input.workerId),
    workerName: orNull(input.workerName),
    role: input.workerRole,
    attendance: input.attendance,
    startTime: working ? input.startTime : null,
    endTime: working ? input.endTime : null,
    overtimeHours: working ? input.overtimeHours : 0,
    task: orNull(input.task),
    notes: orNull(input.notes),
    version,
  };
}

/** POST / PUT body for a safety incident. */
export function safetyIncidentBody(input: SafetyIncidentInput, workOrderId: number | null, version?: number) {
  return {
    workOrderId,
    occurredAt: occurredAt(input.incidentDate, input.incidentTime),
    type: input.incidentType,
    severity: input.severity,
    description: input.description.trim(),
    injuredCount: input.injuredCount,
    location: orNull(input.location),
    peopleInvolved: orNull(input.peopleInvolved),
    equipmentInvolved: orNull(input.equipmentInvolved),
    immediateAction: orNull(input.immediateAction),
    version,
  };
}

/** The backend step that moves an incident to this status. REPORTED is only ever set on create. */
export const INCIDENT_STATUS_ACTION: Record<Exclude<IncidentStatus, 'REPORTED'>, string> = {
  UNDER_INVESTIGATION: 'investigate',
  ACTION_REQUIRED: 'require-action',
  RESOLVED: 'resolve',
  CLOSED: 'close',
};
