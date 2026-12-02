'use client';

import { t } from '../../i18n/t';
import {
  EQUIPMENT_CONDITIONS,
  EQUIPMENT_TYPES,
  EQUIPMENT_USAGE_STATUSES,
  type EquipmentUsageFilters as Filters,
} from '../../types/equipment-usage.types';
import { DateRangeFilter, FilterPanel, FilterSelect } from '../common/RecordListParts';

interface Props {
  id: string;
  filters: Filters;
  sites: { value: string; label: string }[];
  onChange: (filters: Filters) => void;
  onClear: () => void;
}

export function EquipmentUsageFilters({ id, filters, sites, onChange, onClear }: Props) {
  const set =
    <K extends keyof Filters>(name: K) =>
    (value: Filters[K]) =>
      onChange({ ...filters, [name]: value });

  return (
    <FilterPanel id={id} onClear={onClear}>
      <FilterSelect
        id="fr18-eqf-status"
        label={t('equipment.fields.status')}
        value={filters.status}
        options={EQUIPMENT_USAGE_STATUSES.map((s) => ({ value: s, label: t(`workflow.statuses.${s}`) }))}
        onChange={set('status')}
      />
      <FilterSelect
        id="fr18-eqf-type"
        label={t('equipment.fields.equipmentType')}
        value={filters.equipmentType}
        options={EQUIPMENT_TYPES.map((v) => ({ value: v, label: t(`equipment.types.${v}`) }))}
        onChange={set('equipmentType')}
      />
      <FilterSelect
        id="fr18-eqf-site"
        label={t('equipment.fields.site')}
        value={filters.siteRef}
        options={sites}
        onChange={set('siteRef')}
      />
      <FilterSelect
        id="fr18-eqf-condition"
        label={t('equipment.fields.condition')}
        value={filters.condition}
        options={EQUIPMENT_CONDITIONS.map((v) => ({ value: v, label: t(`equipment.conditions.${v}`) }))}
        onChange={set('condition')}
      />
      <DateRangeFilter
        idPrefix="fr18-eqf"
        from={filters.dateFrom}
        to={filters.dateTo}
        onChange={({ from, to }) => onChange({ ...filters, dateFrom: from, dateTo: to })}
      />
    </FilterPanel>
  );
}
