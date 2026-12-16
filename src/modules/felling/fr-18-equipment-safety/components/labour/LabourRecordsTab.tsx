'use client';

/**
 * FR-18 › Labour records: crew attendance and hours per felling work order, with the same
 * New / View / Edit popups and approval workflow as equipment usage (session permission matrix).
 */
import { useImperativeHandle, useMemo, useState, type Ref } from 'react';

import { StatTiles } from '@/shared/components/ui/StatTiles';

import { useLabourRecords } from '../../hooks/useLabourRecords';
import { useWorkflowDialogs } from '../../hooks/useWorkflowDialogs';
import { useFr18T } from '../../i18n/t';
import { EMPTY_LABOUR_FILTERS, type LabourRecordFilters as Filters } from '../../types/labour-record.types';
import type { Fr18User } from '../../types/user.types';
import { filterLabourRecords, summariseLabourRecords } from '../../utils/filter-labour-records';
import { formatNumber } from '../../utils/time';
import {
  RecordFilterBar,
  RecordListBody,
  type RecordTabHandle,
  RuleNote,
  siteOptions,
  tabStyles as styles,
} from '../common/RecordListParts';
import { WorkflowConfirmDialog } from '../common/WorkflowConfirmDialog';

import { LabourRecordDetailDialog } from './LabourRecordDetailDialog';
import { LabourRecordFilters } from './LabourRecordFilters';
import { LabourRecordFormDialog } from './LabourRecordFormDialog';
import { LabourRecordsTable } from './LabourRecordsTable';

export function LabourRecordsTab({ user, ref }: { user: Fr18User; ref?: Ref<RecordTabHandle> }) {
  const t = useFr18T();
  const { records, workOrders, loading, error, reload, actions } = useLabourRecords(user);
  const dialogs = useWorkflowDialogs(user.access, records, actions);

  const [filters, setFilters] = useState<Filters>(EMPTY_LABOUR_FILTERS);

  const filtered = useMemo(() => filterLabourRecords(records, filters), [records, filters]);
  const summary = useMemo(() => summariseLabourRecords(filtered), [filtered]);
  const sites = useMemo(() => siteOptions([...workOrders, ...records]), [workOrders, records]);
  const clearFilters = () => setFilters(EMPTY_LABOUR_FILTERS);

  // The page header's "New" button (proposal: one primary action per page).
  useImperativeHandle(ref, () => ({ openNew: () => dialogs.openForm(null) }));
  return (
    <div className={styles.tab}>
      <StatTiles
        label={t('page.tabs.labour')}
        tiles={[
          { id: 'workers', label: t('labour.summary.workers'), value: summary.workers },
          {
            id: 'hours',
            label: t('labour.summary.hours'),
            value: formatNumber(summary.hours),
            unit: t('common.unitHours'),
          },
          {
            id: 'overtime',
            label: t('labour.summary.overtime'),
            value: formatNumber(summary.overtime),
            unit: t('common.unitHours'),
          },
          {
            id: 'pending',
            label: t('labour.summary.pending'),
            value: summary.pending,
            tone: summary.pending > 0 ? 'warn' : 'neutral',
            active: filters.status === 'SUBMITTED',
            onClick: () => setFilters({ ...filters, status: filters.status === 'SUBMITTED' ? '' : 'SUBMITTED' }),
          },
        ]}
      />

      <RecordFilterBar
        searchLabel={t('labour.searchLabel')}
        searchPlaceholder={t('labour.searchPlaceholder')}
        search={filters.search}
        onSearch={(search) => setFilters({ ...filters, search })}
        shown={filtered.length}
        total={records.length}
        filters={filters}
        onClear={clearFilters}
      >
        <LabourRecordFilters filters={filters} sites={sites} onChange={setFilters} />
      </RecordFilterBar>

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
          access={user.access}
          onView={dialogs.openView}
          onEdit={dialogs.openForm}
        />
      </RecordListBody>

      <RuleNote>{t('labour.wagesNote')}</RuleNote>

      {/* New / Edit popup. openForm() only opens it for users allowed to create or update. */}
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
