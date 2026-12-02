/** Search, filter, sort and summarise labour records. Pure functions. */
import type { LabourRecord, LabourRecordFilters } from '../types/labour-record.types';

export function filterLabourRecords(records: LabourRecord[], filters: LabourRecordFilters): LabourRecord[] {
  const query = filters.search.trim().toLowerCase();

  return records
    .filter((r) => {
      if (filters.status && r.status !== filters.status) return false;
      if (filters.workerRole && r.workerRole !== filters.workerRole) return false;
      if (filters.attendance && r.attendance !== filters.attendance) return false;
      if (filters.siteRef && r.siteRef !== filters.siteRef) return false;
      if (filters.dateFrom && r.workDate < filters.dateFrom) return false;
      if (filters.dateTo && r.workDate > filters.dateTo) return false;
      if (query) {
        const haystack = [r.reference, r.workerName, r.workerId, r.workOrderRef, r.siteName, r.task]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => b.workDate.localeCompare(a.workDate) || b.reference.localeCompare(a.reference));
}

export interface LabourSummary {
  hours: number;
  overtime: number;
  /** Distinct workers who were present or worked a half day. */
  workers: number;
  pending: number;
}

/** Totals for the summary cards. Void records are left out of hours, overtime and workers. */
export function summariseLabourRecords(records: LabourRecord[]): LabourSummary {
  const workers = new Set<string>();
  const sum = records.reduce(
    (acc, r) => {
      if (r.status === 'SUBMITTED') acc.pending += 1;
      if (r.status === 'VOID') return acc;
      acc.hours += r.hoursWorked;
      acc.overtime += r.overtimeHours;
      if (r.attendance === 'PRESENT' || r.attendance === 'HALF_DAY') {
        workers.add((r.workerId || r.workerName).toLowerCase());
      }
      return acc;
    },
    { hours: 0, overtime: 0, pending: 0 },
  );
  return { ...sum, workers: workers.size };
}
