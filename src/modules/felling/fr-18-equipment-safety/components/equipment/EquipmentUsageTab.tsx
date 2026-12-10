
'use client';

/**
 * FR-18 › Equipment usage: summary, search, filters, records table, and the New / View / Edit popups.
 * What each role can do comes from permissions/fr18-permissions.ts (proposal §12).
 */
import { useMemo, useState } from 'react';

import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';

import { useEquipmentUsage } from '../../hooks/useEquipmentUsage';
import { useWorkflowDialogs } from '../../hooks/useWorkflowDialogs';
import { t } from '../../i18n/t';
import { canCreate } from '../../permissions/fr18-permissions';
import { EMPTY_EQUIPMENT_FILTERS, type EquipmentUsageFilters as Filters } from '../../types/equipment-usage.types';
import type { Fr18User } from '../../types/roles.types';
import { filterEquipmentUsage, summariseEquipmentUsage } from '../../utils/filter-equipment-usage';
import { formatNumber } from '../../utils/time';
import {
  countActiveFilters,
  RecordListBody,
  RecordToolbar,
  siteOptions,
  SummaryCards,
  tabStyles as styles,
} from '../common/RecordListParts';
import { WorkflowConfirmDialog } from '../common/WorkflowConfirmDialog';

import { EquipmentUsageDetailDialog } from './EquipmentUsageDetailDialog';
import { EquipmentUsageFilters } from './EquipmentUsageFilters';
import { EquipmentUsageFormDialog } from './EquipmentUsageFormDialog';
import { EquipmentUsageTable } from './EquipmentUsageTable';

export function EquipmentUsageTab({ user }: { user: Fr18User }) {
  const { records, workOrders, loading, error, reload, actions } = useEquipmentUsage(user);
  const dialogs = useWorkflowDialogs(user.role, records, actions);

  const [filters, setFilters] = useState<Filters>(EMPTY_EQUIPMENT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => filterEquipmentUsage(records, filters), [records, filters]);
  const summary = useMemo(() => summariseEquipmentUsage(filtered), [filtered]);
  const sites = useMemo(() => siteOptions([...workOrders, ...records]), [workOrders, records]);
  const clearFilters = () => setFilters(EMPTY_EQUIPMENT_FILTERS);

  return (
    <div className={styles.tab}>
      <SummaryCards label={t('page.tabs.equipment')}>
        <StatCard
          title={t('equipment.summary.hours')}
          value={formatNumber(summary.hours)}
          icon={<Icon name="axe" />}
          tone="neutral"
        />

        <StatCard
          title={t('equipment.summary.fuel')}
          value={formatNumber(summary.fuel, 1)}
          icon={<Icon name="chart" />}
          tone="info"
        />

        <StatCard
          title={t('equipment.summary.pending')}
          value={String(summary.pending)}
          icon={<Icon name="clipboard" />}
          tone="warning"
        />

        <StatCard
          title={t('equipment.summary.breakdowns')}
          value={String(summary.breakdowns)}
          icon={<Icon name="warning" />}
          tone={summary.breakdowns > 0 ? 'danger' : 'neutral'}
        />
      </SummaryCards>

      <div className={styles.card}>
        <RecordToolbar
          idPrefix="fr18-eq"
          searchLabel={t('equipment.searchLabel')}
          searchPlaceholder={t('equipment.searchPlaceholder')}
          search={filters.search}
          onSearch={(search) => setFilters({ ...filters, search })}
          filtersOpen={showFilters}
          onToggleFilters={() => setShowFilters((v) => !v)}
          activeFilterCount={countActiveFilters({ ...filters })}
          newLabel={canCreate(user.role) ? t('equipment.newRecord') : undefined}
          onNew={() => dialogs.openForm(null)}
        />

        {showFilters && (
          <EquipmentUsageFilters
            id="fr18-eq-filters"
            filters={filters}
            sites={sites}
            onChange={setFilters}
            onClear={clearFilters}
          />
        )}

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
            role={user.role}
            onView={dialogs.openView}
            onEdit={dialogs.openForm}
          />
        </RecordListBody>
      </div>

      {/* New / Edit popup. openForm() only opens it for roles allowed to create or update. */}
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
        role={user.role}
        busyAction={dialogs.busyAction}
        actionFailed={dialogs.actionFailed}
        onAction={dialogs.handleAction}
        onClose={dialogs.closeView}
      />

      <WorkflowConfirmDialog
        confirm={dialogs.confirm}
        onConfirm={dialogs.runConfirm}
        onClose={dialogs.closeConfirm}
      />
    </div>
  );
}
