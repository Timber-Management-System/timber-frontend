/** Search, filter, sort and summarise safety incidents. Pure functions. */
import type { SafetyIncident, SafetyIncidentFilters } from '../types/safety-incident.types';

export function filterSafetyIncidents(incidents: SafetyIncident[], filters: SafetyIncidentFilters): SafetyIncident[] {
  const query = filters.search.trim().toLowerCase();

  return incidents
    .filter((i) => {
      if (filters.status && i.status !== filters.status) return false;
      if (filters.incidentType && i.incidentType !== filters.incidentType) return false;
      if (filters.severity && i.severity !== filters.severity) return false;
      if (filters.siteRef && i.siteRef !== filters.siteRef) return false;
      if (filters.dateFrom && i.incidentDate < filters.dateFrom) return false;
      if (filters.dateTo && i.incidentDate > filters.dateTo) return false;
      if (query) {
        const haystack = [
          i.reference,
          i.workOrderRef,
          i.siteName,
          i.location,
          i.peopleInvolved,
          i.equipmentInvolved,
          i.description,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        `${b.incidentDate}T${b.incidentTime}`.localeCompare(`${a.incidentDate}T${a.incidentTime}`) ||
        b.reference.localeCompare(a.reference),
    );
}

export const isOpenIncident = (incident: Pick<SafetyIncident, 'status'>) =>
  incident.status !== 'RESOLVED' && incident.status !== 'CLOSED';

export interface IncidentSummary {
  open: number;
  /** Open incidents rated HIGH or CRITICAL. */
  seriousOpen: number;
  injuries: number;
  nearMisses: number;
}

export function summariseSafetyIncidents(incidents: SafetyIncident[]): IncidentSummary {
  return incidents.reduce<IncidentSummary>(
    (sum, i) => {
      if (isOpenIncident(i)) {
        sum.open += 1;
        if (i.severity === 'HIGH' || i.severity === 'CRITICAL') sum.seriousOpen += 1;
      }
      sum.injuries += i.injuredCount;
      if (i.incidentType === 'NEAR_MISS') sum.nearMisses += 1;
      return sum;
    },
    { open: 0, seriousOpen: 0, injuries: 0, nearMisses: 0 },
  );
}
