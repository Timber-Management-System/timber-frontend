/**
 * FR-18 access rules. Pure functions: no React, no API calls.
 *
 * Source: proposal §12, row "Trees and felling":
 *   Admin R · Mgmt R · Compliance R · Field sup. A C R U · Transport – · Yard R · Sales – · Accountant –
 * Do not widen these (e.g. give Admin C/U) unless the supervisor confirms a change.
 * The backend has the final say; these checks only shape the UI.
 */
import type { IncidentStatus, SafetyIncident } from '../types/safety-incident.types';
import type { Fr18Permission, Fr18Role } from '../types/roles.types';
import type { RecordStatus } from '../types/workflow.types';

export const FELLING_ACCESS: Record<Fr18Role, readonly Fr18Permission[]> = {
  ADMIN: ['R'],
  MANAGEMENT: ['R'],
  COMPLIANCE: ['R'],
  FIELD_SUPERVISOR: ['A', 'C', 'R', 'U'],
  TRANSPORT: [],
  YARD: ['R'],
  SALES: [],
  ACCOUNTANT: [],
};

export function hasPermission(role: Fr18Role, permission: Fr18Permission): boolean {
  return FELLING_ACCESS[role].includes(permission);
}

export const canView = (role: Fr18Role) => hasPermission(role, 'R');
export const canCreate = (role: Fr18Role) => hasPermission(role, 'C');
export const isReadOnly = (role: Fr18Role) => canView(role) && !hasPermission(role, 'C') && !hasPermission(role, 'U');

// ---------------------------------------------------------------------------------------------
// Approval workflow (equipment usage, labour records)
// ---------------------------------------------------------------------------------------------

type WithStatus = { status: RecordStatus };
const isOpen = (record: WithStatus) => record.status === 'DRAFT' || record.status === 'SUBMITTED';

/** Edit is allowed until the record is approved or voided. */
export function canEditRecord(role: Fr18Role, record: WithStatus): boolean {
  return hasPermission(role, 'U') && isOpen(record);
}

export function canSubmitRecord(role: Fr18Role, record: WithStatus): boolean {
  return hasPermission(role, 'U') && record.status === 'DRAFT';
}

export function canApproveRecord(role: Fr18Role, record: WithStatus): boolean {
  return hasPermission(role, 'A') && record.status === 'SUBMITTED';
}

/** Returning a submitted record for correction is part of the approval step. */
export const canReturnRecord = canApproveRecord;

/** BR-09: no delete. A record that is not approved can be voided with a reason. */
export function canVoidRecord(role: Fr18Role, record: WithStatus): boolean {
  return hasPermission(role, 'U') && isOpen(record);
}

// Names used by the equipment usage screens.
export const canEditEquipmentUsage = canEditRecord;
export const canSubmitEquipmentUsage = canSubmitRecord;
export const canApproveEquipmentUsage = canApproveRecord;
export const canReturnEquipmentUsage = canReturnRecord;
export const canVoidEquipmentUsage = canVoidRecord;

// ---------------------------------------------------------------------------------------------
// Safety incidents
// ---------------------------------------------------------------------------------------------

/** Where an incident can go next. */
export const INCIDENT_NEXT_STATUS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  REPORTED: ['UNDER_INVESTIGATION'],
  UNDER_INVESTIGATION: ['ACTION_REQUIRED', 'RESOLVED'],
  ACTION_REQUIRED: ['RESOLVED'],
  RESOLVED: ['CLOSED'],
  CLOSED: [],
};

/** Reporting a new incident is a create (C). */
export const canReportIncident = canCreate;

/** Incident details can be corrected until the investigation has reached a conclusion. */
export function canEditIncident(role: Fr18Role, incident: Pick<SafetyIncident, 'status'>): boolean {
  return hasPermission(role, 'U') && (incident.status === 'REPORTED' || incident.status === 'UNDER_INVESTIGATION');
}

/**
 * Status changes the role may make. Moving the investigation along is an update (U);
 * closing a resolved incident is the sign-off, so it needs approve (A).
 */
export function allowedIncidentTransitions(role: Fr18Role, incident: Pick<SafetyIncident, 'status'>): IncidentStatus[] {
  return INCIDENT_NEXT_STATUS[incident.status].filter((next) => hasPermission(role, next === 'CLOSED' ? 'A' : 'U'));
}
