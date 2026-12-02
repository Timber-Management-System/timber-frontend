/** Safety incident forms: report / edit details, and status change. */
import type {
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  SafetyIncident,
  SafetyIncidentInput,
} from '../types/safety-incident.types';
import { nowTime, timeToMinutes, todayIso } from '../utils/time';

import { checkNumber, checkText, required, type FieldErrors } from './common';

/** Everything is a string while the user is typing. */
export interface SafetyIncidentFormValues {
  incidentDate: string;
  incidentTime: string;
  workOrderRef: string;
  location: string;
  incidentType: IncidentType | '';
  severity: IncidentSeverity | '';
  peopleInvolved: string;
  injuredCount: string;
  equipmentInvolved: string;
  description: string;
  immediateAction: string;
}

export const INCIDENT_LIMITS = {
  location: 120,
  peopleInvolved: 200,
  injuredCount: 50,
  equipmentInvolved: 100,
  description: 1000,
  immediateAction: 500,
  statusNote: 500,
} as const;

export function emptySafetyIncidentForm(): SafetyIncidentFormValues {
  return {
    incidentDate: todayIso(),
    incidentTime: nowTime(),
    workOrderRef: '',
    location: '',
    incidentType: '',
    severity: '',
    peopleInvolved: '',
    injuredCount: '0',
    equipmentInvolved: '',
    description: '',
    immediateAction: '',
  };
}

export function safetyIncidentToForm(incident: SafetyIncident): SafetyIncidentFormValues {
  return {
    incidentDate: incident.incidentDate,
    incidentTime: incident.incidentTime,
    workOrderRef: incident.workOrderRef,
    location: incident.location,
    incidentType: incident.incidentType,
    severity: incident.severity,
    peopleInvolved: incident.peopleInvolved,
    injuredCount: String(incident.injuredCount),
    equipmentInvolved: incident.equipmentInvolved,
    description: incident.description,
    immediateAction: incident.immediateAction,
  };
}

export function validateSafetyIncident(
  values: SafetyIncidentFormValues,
  now: { date: string; time: string } = { date: todayIso(), time: nowTime() },
): FieldErrors<SafetyIncidentFormValues> {
  const errors: FieldErrors<SafetyIncidentFormValues> = {};
  const set = (name: keyof SafetyIncidentFormValues, error: FieldErrors<SafetyIncidentFormValues>[typeof name]) => {
    if (error) errors[name] = error;
  };

  if (!values.incidentDate) errors.incidentDate = required();
  else if (values.incidentDate > now.date) errors.incidentDate = { key: 'validation.futureDate' };

  if (timeToMinutes(values.incidentTime) === null) errors.incidentTime = required();
  else if (values.incidentDate === now.date && values.incidentTime > now.time) {
    errors.incidentTime = { key: 'validation.futureTime' };
  }

  if (!values.workOrderRef) errors.workOrderRef = required();
  set('location', checkText(values.location, INCIDENT_LIMITS.location));
  if (!values.incidentType) errors.incidentType = required();
  if (!values.severity) errors.severity = required();

  const isInjury = values.incidentType === 'INJURY';
  set('peopleInvolved', checkText(values.peopleInvolved, INCIDENT_LIMITS.peopleInvolved, isInjury));

  const count = checkNumber(values.injuredCount, INCIDENT_LIMITS.injuredCount, { integer: true });
  if (count) errors.injuredCount = count;
  else if (isInjury && !(Number(values.injuredCount) >= 1)) errors.injuredCount = { key: 'validation.injuredCount' };

  set(
    'equipmentInvolved',
    checkText(values.equipmentInvolved, INCIDENT_LIMITS.equipmentInvolved, values.incidentType === 'EQUIPMENT_DAMAGE'),
  );
  set('description', checkText(values.description, INCIDENT_LIMITS.description));
  set('immediateAction', checkText(values.immediateAction, INCIDENT_LIMITS.immediateAction));
  return errors;
}

/** Call only after validateSafetyIncident returned no errors. */
export function formToSafetyIncidentInput(values: SafetyIncidentFormValues): SafetyIncidentInput {
  return {
    incidentDate: values.incidentDate,
    incidentTime: values.incidentTime,
    workOrderRef: values.workOrderRef,
    location: values.location.trim(),
    incidentType: values.incidentType as IncidentType,
    severity: values.severity as IncidentSeverity,
    peopleInvolved: values.peopleInvolved.trim(),
    injuredCount: values.injuredCount.trim() ? Number(values.injuredCount) : 0,
    equipmentInvolved: values.equipmentInvolved.trim().toUpperCase(),
    description: values.description.trim(),
    immediateAction: values.immediateAction.trim(),
  };
}

// ---------------------------------------------------------------------------------------------
// Status change
// ---------------------------------------------------------------------------------------------

export interface IncidentStatusFormValues {
  nextStatus: IncidentStatus | '';
  note: string;
}

export function validateIncidentStatusChange(values: IncidentStatusFormValues): FieldErrors<IncidentStatusFormValues> {
  const errors: FieldErrors<IncidentStatusFormValues> = {};
  if (!values.nextStatus) errors.nextStatus = required();
  const note = checkText(values.note, INCIDENT_LIMITS.statusNote);
  if (note) errors.note = note;
  return errors;
}
