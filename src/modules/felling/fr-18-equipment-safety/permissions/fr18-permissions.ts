/**
 * FR-18 access rules. Pure functions: no React, no API calls.
 *
 * What a user may do comes from their session's permission matrix for the "trees-felling" area
 * (src/shared/lib/auth/permissions.ts, proposal §12). By default Forestry supervisor has CRUA, Field team CRU,
 * and Admin, Management, Compliance, Yard manager, Sawmill manager and Owner can only read.
 * The access object is built from the session in hooks/useFr18User.ts.
 * The backend has the final say; these checks only shape the UI.
 */
import type { IncidentStatus, SafetyIncident } from '../types/safety-incident.types';
import type { Fr18Access, Fr18Permission, Fr18User } from '../types/user.types';
import type { RecordStatus } from '../types/workflow.types';

export function hasPermission(access: Fr18Access, permission: Fr18Permission): boolean {
  return access[permission];
}

export const canView = (access: Fr18Access) => hasPermission(access, 'R');
export const canCreate = (access: Fr18Access) => hasPermission(access, 'C');
export const isReadOnly = (access: Fr18Access) =>
  canView(access) && !hasPermission(access, 'C') && !hasPermission(access, 'U');

// ---------------------------------------------------------------------------------------------
// Approval workflow (equipment usage, labour records)
// ---------------------------------------------------------------------------------------------

type WithStatus = { status: RecordStatus };
const isOpen = (record: WithStatus) => record.status === 'DRAFT' || record.status === 'SUBMITTED';

/** Edit is allowed until the record is approved or voided. */
export function canEditRecord(access: Fr18Access, record: WithStatus): boolean {
  return hasPermission(access, 'U') && isOpen(record);
}

export function canSubmitRecord(access: Fr18Access, record: WithStatus): boolean {
  return hasPermission(access, 'U') && record.status === 'DRAFT';
}

// BR-07 four-eyes: the person who entered or last changed a record never approves it.
type WithAuthor = WithStatus & { recordedBy: string; lastEditedBy?: string };

/** Who entered the record, or changed it last. */
export const changedBy = (record: WithAuthor) => record.lastEditedBy ?? record.recordedBy;

/** An approver looking at their own submitted record: show the BR-07 note instead of Approve / Return. */
export function isOwnRecordToApprove(user: Fr18User, record: WithAuthor): boolean {
  return hasPermission(user.access, 'A') && record.status === 'SUBMITTED' && changedBy(record) === user.name;
}

export function canApproveRecord(user: Fr18User, record: WithAuthor): boolean {
  return hasPermission(user.access, 'A') && record.status === 'SUBMITTED' && changedBy(record) !== user.name;
}

/** Returning a submitted record for correction is part of the approval step (same four-eyes rule). */
export const canReturnRecord = canApproveRecord;

/** BR-09: no delete. A record that is not approved can be voided with a reason. */
export function canVoidRecord(access: Fr18Access, record: WithStatus): boolean {
  return hasPermission(access, 'U') && isOpen(record);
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
export function canEditIncident(access: Fr18Access, incident: Pick<SafetyIncident, 'status'>): boolean {
  return hasPermission(access, 'U') && (incident.status === 'REPORTED' || incident.status === 'UNDER_INVESTIGATION');
}

/** BR-07 four-eyes: the person who reported an incident never signs it off (closes it). */
export function isOwnIncidentToClose(user: Fr18User, incident: Pick<SafetyIncident, 'status' | 'reportedBy'>): boolean {
  return hasPermission(user.access, 'A') && incident.status === 'RESOLVED' && incident.reportedBy === user.name;
}

/**
 * Status changes the user may make, as the backend allows them. Moving the investigation along is an update (U).
 * Marking it resolved and closing it are decisions, so they need approve (A); closing is the sign-off and needs
 * someone other than the reporter (BR-07).
 */
export function allowedIncidentTransitions(
  user: Fr18User,
  incident: Pick<SafetyIncident, 'status' | 'reportedBy'>,
): IncidentStatus[] {
  return INCIDENT_NEXT_STATUS[incident.status].filter((next) =>
    next === 'CLOSED'
      ? hasPermission(user.access, 'A') && incident.reportedBy !== user.name
      : next === 'RESOLVED'
        ? hasPermission(user.access, 'A')
        : hasPermission(user.access, 'U'),
  );
}
