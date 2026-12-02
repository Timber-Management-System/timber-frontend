/** Labour record form: values, validation and conversion to the API input. */
import {
  WORKING_ATTENDANCE,
  type Attendance,
  type LabourRecord,
  type LabourRecordInput,
  type WorkerRole,
} from '../types/labour-record.types';
import { hoursBetween, timeToMinutes, todayIso } from '../utils/time';

import { checkNumber, checkText, required, type FieldErrors } from './common';

/** Everything is a string while the user is typing. */
export interface LabourRecordFormValues {
  workDate: string;
  workOrderRef: string;
  workerName: string;
  workerId: string;
  workerRole: WorkerRole | '';
  attendance: Attendance | '';
  startTime: string;
  endTime: string;
  overtimeHours: string;
  task: string;
  notes: string;
}

export const LABOUR_LIMITS = {
  workerName: 80,
  workerId: 20,
  task: 120,
  notes: 500,
  overtimeHours: 12,
  shiftHours: 16,
} as const;

export const isWorking = (attendance: Attendance | '') => attendance !== '' && WORKING_ATTENDANCE.includes(attendance);

export function emptyLabourRecordForm(): LabourRecordFormValues {
  return {
    workDate: todayIso(),
    workOrderRef: '',
    workerName: '',
    workerId: '',
    workerRole: '',
    attendance: 'PRESENT',
    startTime: '',
    endTime: '',
    overtimeHours: '',
    task: '',
    notes: '',
  };
}

export function labourRecordToForm(record: LabourRecord): LabourRecordFormValues {
  return {
    workDate: record.workDate,
    workOrderRef: record.workOrderRef,
    workerName: record.workerName,
    workerId: record.workerId,
    workerRole: record.workerRole,
    attendance: record.attendance,
    startTime: record.startTime,
    endTime: record.endTime,
    overtimeHours: record.overtimeHours ? String(record.overtimeHours) : '',
    task: record.task,
    notes: record.notes,
  };
}

export function validateLabourRecord(
  values: LabourRecordFormValues,
  today: string = todayIso(),
): FieldErrors<LabourRecordFormValues> {
  const errors: FieldErrors<LabourRecordFormValues> = {};
  const set = (name: keyof LabourRecordFormValues, error: FieldErrors<LabourRecordFormValues>[typeof name]) => {
    if (error) errors[name] = error;
  };

  if (!values.workDate) errors.workDate = required();
  else if (values.workDate > today) errors.workDate = { key: 'validation.futureDate' };

  if (!values.workOrderRef) errors.workOrderRef = required();
  set('workerName', checkText(values.workerName, LABOUR_LIMITS.workerName));
  set('workerId', checkText(values.workerId, LABOUR_LIMITS.workerId, false));
  if (!values.workerRole) errors.workerRole = required();
  if (!values.attendance) errors.attendance = required();

  if (isWorking(values.attendance)) {
    if (timeToMinutes(values.startTime) === null) errors.startTime = required();
    if (timeToMinutes(values.endTime) === null) errors.endTime = required();
    else if (!errors.startTime) {
      const hours = hoursBetween(values.startTime, values.endTime);
      if (hours === null) errors.endTime = { key: 'validation.endBeforeStart' };
      else if (hours > LABOUR_LIMITS.shiftHours) {
        errors.endTime = { key: 'validation.shiftTooLong', params: { max: LABOUR_LIMITS.shiftHours } };
      }
    }
    set('overtimeHours', checkNumber(values.overtimeHours, LABOUR_LIMITS.overtimeHours));
  }
  // Absent / on leave: the time fields are hidden and formToLabourRecordInput() clears them,
  // so leftover values are not errors.

  set('task', checkText(values.task, LABOUR_LIMITS.task, false));
  set('notes', checkText(values.notes, LABOUR_LIMITS.notes, false));
  return errors;
}

/** Call only after validateLabourRecord returned no errors. Times and overtime are cleared when not working. */
export function formToLabourRecordInput(values: LabourRecordFormValues): LabourRecordInput {
  const working = isWorking(values.attendance);
  return {
    workDate: values.workDate,
    workOrderRef: values.workOrderRef,
    workerName: values.workerName.trim(),
    workerId: values.workerId.trim().toUpperCase(),
    workerRole: values.workerRole as WorkerRole,
    attendance: values.attendance as Attendance,
    startTime: working ? values.startTime : '',
    endTime: working ? values.endTime : '',
    overtimeHours: working && values.overtimeHours.trim() ? Number(values.overtimeHours) : 0,
    task: values.task.trim(),
    notes: values.notes.trim(),
  };
}
