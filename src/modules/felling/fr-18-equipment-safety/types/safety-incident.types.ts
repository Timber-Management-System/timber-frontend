/**
 * Safety incidents (FR-18). Incidents are never deleted or voided: every report stays on record.
 * Field names are a proposal until the backend publishes its DTO in docs/api/.
 *
 * Status tracking:
 *   REPORTED → UNDER_INVESTIGATION → ACTION_REQUIRED → RESOLVED → CLOSED (locked)
 *                                  ↘──────────────────↗
 * (an investigation can go straight to RESOLVED when no corrective action is needed)
 */
export const INCIDENT_TYPES = [
  'INJURY',
  'NEAR_MISS',
  'EQUIPMENT_DAMAGE',
  'PROPERTY_DAMAGE',
  'ENVIRONMENTAL',
  'OTHER',
] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

export const INCIDENT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_STATUSES = ['REPORTED', 'UNDER_INVESTIGATION', 'ACTION_REQUIRED', 'RESOLVED', 'CLOSED'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

/** One entry in the incident's status history. */
export interface IncidentStatusChange {
  status: IncidentStatus;
  by: string;
  at: string;
  note: string;
}

export interface SafetyIncident {
  id: string;
  /** Shown in JetBrains Mono, e.g. 'INC-0007'. */
  reference: string;
  /** ISO date, YYYY-MM-DD. */
  incidentDate: string;
  /** HH:mm. */
  incidentTime: string;
  workOrderRef: string;
  siteRef: string;
  siteName: string;
  /** Where on the site, e.g. 'Landing 2, near the skid trail'. */
  location: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  /** Names of the people involved, as written by the reporter. */
  peopleInvolved: string;
  injuredCount: number;
  /** Equipment ID(s) involved, if any. */
  equipmentInvolved: string;
  description: string;
  immediateAction: string;
  status: IncidentStatus;
  /** Set when the incident moves to ACTION_REQUIRED. */
  correctiveAction?: string;
  /** Set when the incident is RESOLVED. */
  resolution?: string;
  reportedBy: string;
  createdAt: string;
  updatedAt: string;
  history: IncidentStatusChange[];
}

export interface SafetyIncidentInput {
  incidentDate: string;
  incidentTime: string;
  workOrderRef: string;
  location: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  peopleInvolved: string;
  injuredCount: number;
  equipmentInvolved: string;
  description: string;
  immediateAction: string;
}

export interface SafetyIncidentFilters {
  search: string;
  status: IncidentStatus | '';
  incidentType: IncidentType | '';
  severity: IncidentSeverity | '';
  siteRef: string;
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_INCIDENT_FILTERS: SafetyIncidentFilters = {
  search: '',
  status: '',
  incidentType: '',
  severity: '',
  siteRef: '',
  dateFrom: '',
  dateTo: '',
};
