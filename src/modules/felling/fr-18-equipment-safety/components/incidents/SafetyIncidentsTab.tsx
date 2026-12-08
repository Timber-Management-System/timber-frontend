'use client';

/**
 * FR-18 › Safety incidents: report, view, edit and track incidents through
 *   Reported → Under investigation → Action required → Resolved → Closed.
 * Session permissions ("trees-felling"): create (C) reports, update (U) edits and moves the investigation on,
 * approve (A) closes; read-only users can only view. Incidents are never deleted.
 */
import { useImperativeHandle, useMemo, useState, type Ref } from 'react';

import { StatTiles } from '@/shared/components/ui/StatTiles';

import { useSafetyIncidents } from '../../hooks/useSafetyIncidents';
import { useFr18T } from '../../i18n/t';
import { allowedIncidentTransitions, canEditIncident, canReportIncident } from '../../permissions/fr18-permissions';
import type { Fr18User } from '../../types/user.types';
import {
  EMPTY_INCIDENT_FILTERS,
  type SafetyIncident,
  type SafetyIncidentFilters as Filters,
} from '../../types/safety-incident.types';
import { filterSafetyIncidents, summariseSafetyIncidents } from '../../utils/filter-safety-incidents';
import {
  hasActiveFilters,
  RecordFilterBar,
  RecordListBody,
  type RecordTabHandle,
  RuleNote,
  siteOptions,
  tabStyles as styles,
} from '../common/RecordListParts';

import { IncidentDetailDialog } from './IncidentDetailDialog';
import { IncidentFilters } from './IncidentFilters';
import { IncidentFormDialog } from './IncidentFormDialog';
import { IncidentStatusDialog } from './IncidentStatusDialog';
import { IncidentsTable } from './IncidentsTable';

export function SafetyIncidentsTab({ user, ref }: { user: Fr18User; ref?: Ref<RecordTabHandle> }) {
  const t = useFr18T();
  const { incidents, workOrders, loading, error, reload, actions } = useSafetyIncidents(user);

  const [filters, setFilters] = useState<Filters>(EMPTY_INCIDENT_FILTERS);
  // The form is remounted (session key) on every open so it always starts fresh.
  const [form, setForm] = useState<{ open: boolean; incident: SafetyIncident | null; session: number }>({
    open: false,
    incident: null,
    session: 0,
  });
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [statusTargetId, setStatusTargetId] = useState<string | null>(null);

  const filtered = useMemo(() => filterSafetyIncidents(incidents, filters), [incidents, filters]);
  const summary = useMemo(() => summariseSafetyIncidents(filtered), [filtered]);
  const sites = useMemo(() => siteOptions([...workOrders, ...incidents]), [workOrders, incidents]);
  const clearFilters = () => setFilters(EMPTY_INCIDENT_FILTERS);

  // Always show the latest copy, so the View popup updates after a status change.
  const find = (id: string | null) => (id ? (incidents.find((i) => i.id === id) ?? null) : null);
  const viewing = find(viewingId);
  const statusTarget = find(statusTargetId);

  /** New (incident = null) or Edit. Guarded here too, not only by hiding the buttons. */
  function openForm(incident: SafetyIncident | null) {
    if (incident ? !canEditIncident(user.access, incident) : !canReportIncident(user.access)) return;
    setViewingId(null);
    setForm((f) => ({ open: true, incident, session: f.session + 1 }));
  }

  function openStatusChange(incident: SafetyIncident) {
    if (allowedIncidentTransitions(user, incident).length === 0) return;
    setStatusTargetId(incident.id);
  }

  // The page header's "New" button (proposal: one primary action per page).
  useImperativeHandle(ref, () => ({ openNew: () => openForm(null) }));
  return (
    <div className={styles.tab}>
      <StatTiles
        label={t('page.tabs.incidents')}
        tiles={[
          {
            id: 'open',
            label: t('incidents.summary.open'),
            value: summary.open,
            tone: summary.open > 0 ? 'warn' : 'neutral',
          },
          {
            id: 'seriousOpen',
            label: t('incidents.summary.seriousOpen'),
            value: summary.seriousOpen,
            tone: summary.seriousOpen > 0 ? 'crit' : 'neutral',
          },
          { id: 'injuries', label: t('incidents.summary.injuries'), value: summary.injuries },
          { id: 'nearMisses', label: t('incidents.summary.nearMisses'), value: summary.nearMisses },
        ]}
      />

      <RecordFilterBar
        searchLabel={t('incidents.searchLabel')}
        searchPlaceholder={t('incidents.searchPlaceholder')}
        search={filters.search}
        onSearch={(search) => setFilters({ ...filters, search })}
        shown={filtered.length}
        total={incidents.length}
        active={hasActiveFilters({ ...filters })}
        onClear={clearFilters}
      >
        <IncidentFilters filters={filters} sites={sites} onChange={setFilters} />
      </RecordFilterBar>

      <RecordListBody
        loading={loading}
        error={error}
        onRetry={reload}
        shown={filtered.length}
        total={incidents.length}
        emptyIcon="shield"
        emptyTitle={t('incidents.emptyTitle')}
        emptyText={t('incidents.emptyText')}
        noMatchTitle={t('incidents.noMatchTitle')}
        noMatchText={t('incidents.noMatchText')}
        onClearFilters={clearFilters}
      >
        <IncidentsTable
          incidents={filtered}
          access={user.access}
          onView={(i) => setViewingId(i.id)}
          onEdit={openForm}
        />
      </RecordListBody>

      <RuleNote>{t('incidents.neverDeleted')}</RuleNote>

      {/* Report / Edit popup. openForm() only opens it for users allowed to create or update. */}
      <IncidentFormDialog
        key={form.session}
        open={form.open}
        incident={form.incident}
        workOrders={workOrders}
        onSave={(input) => (form.incident ? actions.update(form.incident.id, input) : actions.report(input))}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
      />

      <IncidentDetailDialog
        incident={viewing}
        user={user}
        onEdit={openForm}
        onChangeStatus={openStatusChange}
        onClose={() => setViewingId(null)}
      />

      <IncidentStatusDialog
        incident={statusTarget}
        user={user}
        onConfirm={(next, note) =>
          statusTarget ? actions.changeStatus(statusTarget.id, next, note) : Promise.resolve()
        }
        onClose={() => setStatusTargetId(null)}
      />
    </div>
  );
}
