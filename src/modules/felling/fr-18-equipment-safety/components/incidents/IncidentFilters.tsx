'use client';

import { useFr18T } from '../../i18n/t';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  INCIDENT_TYPES,
  type SafetyIncidentFilters as Filters,
} from '../../types/safety-incident.types';
import { DateRangeFilter, FilterSelect } from '../common/RecordListParts';

interface Props {
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
}

export function IncidentFilters({ filters, sites, onChange }: Props) {
  const t = useFr18T();
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <>
      <FilterSelect
        label={t('incidents.fields.status')}
        value={filters.status}
        options={INCIDENT_STATUSES.map((s) => ({ value: s, label: t(`incidents.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        label={t('incidents.fields.incidentType')}
        value={filters.incidentType}
        options={INCIDENT_TYPES.map((v) => ({ value: v, label: t(`incidents.types.${v}`) }))}
        onChange={set('incidentType')}
      />
      <FilterSelect
        label={t('incidents.fields.severity')}
        value={filters.severity}
        options={INCIDENT_SEVERITIES.map((v) => ({ value: v, label: t(`incidents.severities.${v}`) }))}
        onChange={set('severity')}
      />
      <FilterSelect
        label={t('incidents.fields.site')}
        value={filters.siteRef}
        options={sites}
        onChange={set('siteRef')}
      />
      <DateRangeFilter
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </>
  );
}
