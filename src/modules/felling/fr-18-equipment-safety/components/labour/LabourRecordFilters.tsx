'use client';

import { useFr18T } from '../../i18n/t';
import { ATTENDANCE_TYPES, WORKER_ROLES, type LabourRecordFilters as Filters } from '../../types/labour-record.types';
import { RECORD_STATUSES } from '../../types/workflow.types';
import { DateRangeFilter, FilterSelect } from '../common/RecordListParts';

interface Props {
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
}

export function LabourRecordFilters({ filters, sites, onChange }: Props) {
  const t = useFr18T();
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <>
      <FilterSelect
        label={t('labour.fields.status')}
        value={filters.status}
        options={RECORD_STATUSES.map((s) => ({ value: s, label: t(`workflow.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        label={t('labour.fields.workerRole')}
        value={filters.workerRole}
        options={WORKER_ROLES.map((v) => ({ value: v, label: t(`labour.roles.${v}`) }))}
        onChange={set('workerRole')}
      />
      <FilterSelect
        label={t('labour.fields.attendance')}
        value={filters.attendance}
        options={ATTENDANCE_TYPES.map((v) => ({ value: v, label: t(`labour.attendance.${v}`) }))}
        onChange={set('attendance')}
      />
      <FilterSelect label={t('labour.fields.site')} value={filters.siteRef} options={sites} onChange={set('siteRef')} />
      <DateRangeFilter
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </>
  );
}
