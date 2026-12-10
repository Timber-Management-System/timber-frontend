
'use client';

/**
 * FR-18 › Labour records: crew attendance and hours per felling work order, with the same
 * New / View / Edit popups and approval workflow as equipment usage (proposal §12 permissions).
 */
import { useMemo, useState } from 'react';

import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';

import { useLabourRecords } from '../../hooks/useLabourRecords';
import { useWorkflowDialogs } from '../../hooks/useWorkflowDialogs';
import { t } from '../../i18n/t';
import { canCreate } from '../../permissions/fr18-permissions';
import { EMPTY_LABOUR_FILTERS, type LabourRecordFilters as Filters } from '../../types/labour-record.types';
import type { Fr18User } from '../../types/roles.types';
import { filterLabourRecords, summariseLabourRecords } from '../../utils/filter-labour-records';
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

import { LabourRecordDetailDialog } from './LabourRecordDetailDialog';
import { LabourRecordFilters } from './LabourRecordFilters';
import { LabourRecordFormDialog } from './LabourRecordFormDialog';
import { LabourRecordsTable } from './LabourRecordsTable';

export function LabourRecordsTab({ user }: { user: Fr18User }) {
  const { records, workOrders, loading, error, reload, actions } = useLabourRecords(user);
  const dialogs = useWorkflowDialogs(user.role, records, actions);

  const [filters, setFilters] = useState<Filters>(EMPTY_LABOUR_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => filterLabourRecords(records, filters), [records, filters]);
  const summary = useMemo(() => summariseLabourRecords(filtered), [filtered]);
  const sites = useMemo(() => siteOptions([...workOrders, ...records]), [workOrders, records]);
  const clearFilters = () => setFilters(EMPTY_LABOUR_FILTERS);

  return (
    <div className={styles.tab}>
      <SummaryCards label={t('page.tabs.labour')}>
        <StatCard
          title={t('labour.summary.workers')}
          value={String(summary.workers)}
          icon={<Icon name="user" />}
          tone="neutral"
        />

        <StatCard
          title={t('labour.summary.hours')}
          value={formatNumber(summary.hours)}
          icon={<Icon name="calendar" />}
          tone="neutral"
        />

        <StatCard
          title={t('labour.summary.overtime')}
          value={formatNumber(summary.overtime)}
          icon={<Icon name="chart" />}
          tone="info"
        />

        <StatCard
          title={t('labour.summary.pending')}
          value={String(summary.pending)}
          icon={<Icon name="clipboard" />}
          tone="warning"
        />
      </SummaryCards>

      <div className={styles.card}>
        <RecordToolbar
          idPrefix="fr18-lab"
          searchLabel={t('labour.searchLabel')}
          searchPlaceholder={t('labour.searchPlaceholder')}
          search={filters.search}
          onSearch={(search) => setFilters({ ...filters, search })}
          filtersOpen={showFilters}
          onToggleFilters={() => setShowFilters((v) => !v)}
          activeFilterCount={countActiveFilters({ ...filters })}
          newLabel={canCreate(user.role) ? t('labour.newRecord') : undefined}
          onNew={() => dialogs.openForm(null)}
        />

        {showFilters && (
          <LabourRecordFilters
            id="fr18-lab-filters"
            filters={filters}
            sites={sites}
            onChange={setFilters}
            onClear={clearFilters}
          />
        )}

        <p className={styles.note}>
          <Icon name="info" size={16} />
          {t('labour.wagesNote')}
        </p>

        <RecordListBody
          loading={loading}
          error={error}
          onRetry={reload}
          shown={filtered.length}
          total={records.length}
          emptyIcon="user"
          emptyTitle={t('labour.emptyTitle')}
          emptyText={t('labour.emptyText')}
          noMatchTitle={t('labour.noMatchTitle')}
          noMatchText={t('labour.noMatchText')}
          onClearFilters={clearFilters}
        >
          <LabourRecordsTable
            records={filtered}
            role={user.role}
            onView={dialogs.openView}
            onEdit={dialogs.openForm}
          />
        </RecordListBody>
      </div>

      {/* New / Edit popup. openForm() only opens it for roles allowed to create or update. */}
      <LabourRecordFormDialog
        key={dialogs.form.session}
        open={dialogs.form.open}
        record={dialogs.form.record}
        workOrders={workOrders}
        onSave={(input) =>
          dialogs.form.record ? actions.update(dialogs.form.record.id, input) : actions.create(input)
        }
        onClose={dialogs.closeForm}
      />

      <LabourRecordDetailDialog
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
