'use client';

import { t } from '../../i18n/t';
import { ATTENDANCE_TYPES, WORKER_ROLES, type LabourRecordFilters as Filters } from '../../types/labour-record.types';
import { RECORD_STATUSES } from '../../types/workflow.types';
import { DateRangeFilter, FilterPanel, FilterSelect } from '../common/RecordListParts';

interface Props {
  id: string;
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
  onClear: () => void;
}

export function LabourRecordFilters({ id, filters, sites, onChange, onClear }: Props) {
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <FilterPanel id={id} onClear={onClear}>
      <FilterSelect
        id="fr18-labf-status"
        label={t('labour.fields.status')}
        value={filters.status}
        options={RECORD_STATUSES.map((s) => ({ value: s, label: t(`workflow.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        id="fr18-labf-role"
        label={t('labour.fields.workerRole')}
        value={filters.workerRole}
        options={WORKER_ROLES.map((v) => ({ value: v, label: t(`labour.roles.${v}`) }))}
        onChange={set('workerRole')}
      />
      <FilterSelect
        id="fr18-labf-attendance"
        label={t('labour.fields.attendance')}
        value={filters.attendance}
        options={ATTENDANCE_TYPES.map((v) => ({ value: v, label: t(`labour.attendance.${v}`) }))}
        onChange={set('attendance')}
      />
      <FilterSelect
        id="fr18-labf-site"
        label={t('labour.fields.site')}
        value={filters.siteRef}
        options={sites}
        onChange={set('siteRef')}
      />
      <DateRangeFilter
        idPrefix="fr18-labf"
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </FilterPanel>
  );
}
