/** Search, filter, sort and summarise equipment usage records. Pure functions. */
import type { EquipmentUsage, EquipmentUsageFilters } from '../types/equipment-usage.types';

export function filterEquipmentUsage(records: EquipmentUsage[], filters: EquipmentUsageFilters): EquipmentUsage[] {
  const query = filters.search.trim().toLowerCase();

  return records
    .filter((r) => {
      if (filters.status && r.status !== filters.status) return false;
      if (filters.equipmentType && r.equipmentType !== filters.equipmentType) return false;
      if (filters.siteRef && r.siteRef !== filters.siteRef) return false;
      if (filters.condition && r.condition !== filters.condition) return false;
      // ISO dates compare correctly as strings.
      if (filters.dateFrom && r.usageDate < filters.dateFrom) return false;
      if (filters.dateTo && r.usageDate > filters.dateTo) return false;
      if (query) {
        const haystack = [r.reference, r.equipmentCode, r.operatorName, r.workOrderRef, r.siteName]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => b.usageDate.localeCompare(a.usageDate) || b.reference.localeCompare(a.reference));
}

export interface EquipmentUsageSummary {
  hours: number;
  fuel: number;
  pending: number;
  breakdowns: number;
}

/** Totals for the summary cards. Void records are left out of hours and fuel. */
export function summariseEquipmentUsage(records: EquipmentUsage[]): EquipmentUsageSummary {
  return records.reduce<EquipmentUsageSummary>(
    (sum, r) => {
      if (r.status === 'SUBMITTED') sum.pending += 1;
      if (r.status === 'VOID') return sum;
      sum.hours += r.hoursUsed;
      sum.fuel += r.fuelLitres ?? 0;
      if (r.condition === 'BREAKDOWN') sum.breakdowns += 1;
      return sum;
    },
    { hours: 0, fuel: 0, pending: 0, breakdowns: 0 },
  );
}
