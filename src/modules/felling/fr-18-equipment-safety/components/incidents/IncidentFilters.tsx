'use client';

import { t } from '../../i18n/t';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  INCIDENT_TYPES,
  type SafetyIncidentFilters as Filters,
} from '../../types/safety-incident.types';
import { DateRangeFilter, FilterPanel, FilterSelect } from '../common/RecordListParts';

interface Props {
  id: string;
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
  onClear: () => void;
}

export function IncidentFilters({ id, filters, sites, onChange, onClear }: Props) {
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <FilterPanel id={id} onClear={onClear}>
      <FilterSelect
        id="fr18-incf-status"
        label={t('incidents.fields.status')}
        value={filters.status}
        options={INCIDENT_STATUSES.map((s) => ({ value: s, label: t(`incidents.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        id="fr18-incf-type"
        label={t('incidents.fields.incidentType')}
        value={filters.incidentType}
        options={INCIDENT_TYPES.map((v) => ({ value: v, label: t(`incidents.types.${v}`) }))}
        onChange={set('incidentType')}
      />
      <FilterSelect
        id="fr18-incf-severity"
        label={t('incidents.fields.severity')}
        value={filters.severity}
        options={INCIDENT_SEVERITIES.map((v) => ({ value: v, label: t(`incidents.severities.${v}`) }))}
        onChange={set('severity')}
      />
      <FilterSelect
        id="fr18-incf-site"
        label={t('incidents.fields.site')}
        value={filters.siteRef}
        options={sites}
        onChange={set('siteRef')}
      />
      <DateRangeFilter
        idPrefix="fr18-incf"
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </FilterPanel>
  );
}
