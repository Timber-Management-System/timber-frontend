'use client';

import { useFr18T } from '../../i18n/t';
import {
  EQUIPMENT_CONDITIONS,
  EQUIPMENT_TYPES,
  EQUIPMENT_USAGE_STATUSES,
  type EquipmentUsageFilters as Filters,
} from '../../types/equipment-usage.types';
import { DateRangeFilter, FilterSelect } from '../common/RecordListParts';

interface Props {
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
}

export function EquipmentUsageFilters({ filters, sites, onChange }: Props) {
  const t = useFr18T();
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <>
      <FilterSelect
        label={t('equipment.fields.status')}
        value={filters.status}
        options={EQUIPMENT_USAGE_STATUSES.map((s) => ({ value: s, label: t(`workflow.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        label={t('equipment.fields.equipmentType')}
        value={filters.equipmentType}
        options={EQUIPMENT_TYPES.map((v) => ({ value: v, label: t(`equipment.types.${v}`) }))}
        onChange={set('equipmentType')}
      />
      <FilterSelect
        label={t('equipment.fields.site')}
        value={filters.siteRef}
        options={sites}
        onChange={set('siteRef')}
      />
      <FilterSelect
        label={t('equipment.fields.condition')}
        value={filters.condition}
        options={EQUIPMENT_CONDITIONS.map((v) => ({ value: v, label: t(`equipment.conditions.${v}`) }))}
        onChange={set('condition')}
      />
      <DateRangeFilter
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </>
  );
}
