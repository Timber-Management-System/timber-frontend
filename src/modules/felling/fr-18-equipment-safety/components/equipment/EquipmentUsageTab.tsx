'use client';

/**
 * FR-18 › Equipment usage: summary, search, filters, records table, and the New / View / Edit popups.
 * What the user can do comes from permissions/fr18-permissions.ts (session permission matrix).
 */
import { useImperativeHandle, useMemo, useState, type Ref } from 'react';

import { StatTiles } from '@/shared/components/ui/StatTiles';

import { useEquipmentUsage } from '../../hooks/useEquipmentUsage';
import { useWorkflowDialogs } from '../../hooks/useWorkflowDialogs';
import { useFr18T } from '../../i18n/t';
import { EMPTY_EQUIPMENT_FILTERS, type EquipmentUsageFilters as Filters } from '../../types/equipment-usage.types';
import type { Fr18User } from '../../types/user.types';
import { filterEquipmentUsage, summariseEquipmentUsage } from '../../utils/filter-equipment-usage';
import { formatNumber } from '../../utils/time';
import {
  RecordFilterBar,
  RecordListBody,
  type RecordTabHandle,
  siteOptions,
  tabStyles as styles,
} from '../common/RecordListParts';
import { WorkflowConfirmDialog } from '../common/WorkflowConfirmDialog';

import { EquipmentUsageDetailDialog } from './EquipmentUsageDetailDialog';
import { EquipmentUsageFilters } from './EquipmentUsageFilters';
import { EquipmentUsageFormDialog } from './EquipmentUsageFormDialog';
import { EquipmentUsageTable } from './EquipmentUsageTable';

export function EquipmentUsageTab({ user, ref }: { user: Fr18User; ref?: Ref<RecordTabHandle> }) {
  const t = useFr18T();
  const { records, workOrders, loading, error, reload, actions } = useEquipmentUsage(user);
  const dialogs = useWorkflowDialogs(user.access, records, actions);

  const [filters, setFilters] = useState<Filters>(EMPTY_EQUIPMENT_FILTERS);

  const filtered = useMemo(() => filterEquipmentUsage(records, filters), [records, filters]);
  const summary = useMemo(() => summariseEquipmentUsage(filtered), [filtered]);
  const sites = useMemo(() => siteOptions([...workOrders, ...records]), [workOrders, records]);
  const clearFilters = () => setFilters(EMPTY_EQUIPMENT_FILTERS);

  // The page header's "New" button (proposal: one primary action per page).
  useImperativeHandle(ref, () => ({ openNew: () => dialogs.openForm(null) }));
  return (
    <div className={styles.tab}>
      <StatTiles
        label={t('page.tabs.equipment')}
        tiles={[
          {
            id: 'hours',
            label: t('equipment.summary.hours'),
            value: formatNumber(summary.hours),
            unit: t('common.unitHours'),
          },
          {
            id: 'fuel',
            label: t('equipment.summary.fuel'),
            value: formatNumber(summary.fuel, 1),
            unit: t('common.unitLitres'),
          },
          {
            id: 'pending',
            label: t('equipment.summary.pending'),
            value: summary.pending,
            tone: summary.pending > 0 ? 'warn' : 'neutral',
            active: filters.status === 'SUBMITTED',
            onClick: () => setFilters({ ...filters, status: filters.status === 'SUBMITTED' ? '' : 'SUBMITTED' }),
          },
          {
            id: 'breakdowns',
            label: t('equipment.summary.breakdowns'),
            value: summary.breakdowns,
            tone: summary.breakdowns > 0 ? 'crit' : 'neutral',
            active: filters.condition === 'BREAKDOWN',
            onClick: () => setFilters({ ...filters, condition: filters.condition === 'BREAKDOWN' ? '' : 'BREAKDOWN' }),
          },
        ]}
      />

      <RecordFilterBar
        searchLabel={t('equipment.searchLabel')}
        searchPlaceholder={t('equipment.searchPlaceholder')}
        search={filters.search}
        onSearch={(search) => setFilters({ ...filters, search })}
        shown={filtered.length}
        total={records.length}
        filters={filters}
        onClear={clearFilters}
      >
        <EquipmentUsageFilters filters={filters} sites={sites} onChange={setFilters} />
      </RecordFilterBar>

      <RecordListBody
        loading={loading}
        error={error}
        onRetry={reload}
        shown={filtered.length}
        total={records.length}
        emptyTitle={t('equipment.emptyTitle')}
        emptyText={t('equipment.emptyText')}
        noMatchTitle={t('equipment.noMatchTitle')}
        noMatchText={t('equipment.noMatchText')}
        onClearFilters={clearFilters}
      >
        <EquipmentUsageTable
          records={filtered}
          access={user.access}
          onView={dialogs.openView}
          onEdit={dialogs.openForm}
        />
      </RecordListBody>

      {/* New / Edit popup. openForm() only opens it for users allowed to create or update. */}
      <EquipmentUsageFormDialog
        key={dialogs.form.session}
        open={dialogs.form.open}
        record={dialogs.form.record}
        workOrders={workOrders}
        onSave={(input) =>
          dialogs.form.record ? actions.update(dialogs.form.record.id, input) : actions.create(input)
        }
        onClose={dialogs.closeForm}
      />

      <EquipmentUsageDetailDialog
        record={dialogs.viewing}
        user={user}
        busyAction={dialogs.busyAction}
        actionFailed={dialogs.actionFailed}
        onAction={dialogs.handleAction}
        onClose={dialogs.closeView}
      />

      <WorkflowConfirmDialog confirm={dialogs.confirm} onConfirm={dialogs.runConfirm} onClose={dialogs.closeConfirm} />
    </div>
  );
}
