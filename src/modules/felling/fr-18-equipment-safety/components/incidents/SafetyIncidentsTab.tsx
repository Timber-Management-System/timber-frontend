
'use client';

/**
 * FR-18 › Safety incidents: report, view, edit and track incidents through
 *   Reported → Under investigation → Action required → Resolved → Closed.
 * Proposal §12: Field supervisor reports (C), edits and moves the investigation on (U) and closes (A);
 * Admin, Management, Compliance and Yard can only view. Incidents are never deleted.
 */
import { useMemo, useState } from 'react';

import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';

import { useSafetyIncidents } from '../../hooks/useSafetyIncidents';
import { t } from '../../i18n/t';
import { allowedIncidentTransitions, canEditIncident, canReportIncident } from '../../permissions/fr18-permissions';
import type { Fr18User } from '../../types/roles.types';
import {
  EMPTY_INCIDENT_FILTERS,
  type SafetyIncident,
  type SafetyIncidentFilters as Filters,
} from '../../types/safety-incident.types';
import { filterSafetyIncidents, summariseSafetyIncidents } from '../../utils/filter-safety-incidents';
import {
  countActiveFilters,
  RecordListBody,
  RecordToolbar,
  siteOptions,
  SummaryCards,
  tabStyles as styles,
} from '../common/RecordListParts';

import { IncidentDetailDialog } from './IncidentDetailDialog';
import { IncidentFilters } from './IncidentFilters';
import { IncidentFormDialog } from './IncidentFormDialog';
import { IncidentStatusDialog } from './IncidentStatusDialog';
import { IncidentsTable } from './IncidentsTable';

export function SafetyIncidentsTab({ user }: { user: Fr18User }) {
  const { incidents, workOrders, loading, error, reload, actions } = useSafetyIncidents(user);

  const [filters, setFilters] = useState<Filters>(EMPTY_INCIDENT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);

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
    if (incident ? !canEditIncident(user.role, incident) : !canReportIncident(user.role)) return;
    setViewingId(null);
    setForm((f) => ({ open: true, incident, session: f.session + 1 }));
  }

  function openStatusChange(incident: SafetyIncident) {
    if (allowedIncidentTransitions(user.role, incident).length === 0) return;
    setStatusTargetId(incident.id);
  }

  return (
    <div className={styles.tab}>
      <SummaryCards label={t('page.tabs.incidents')}>
        <StatCard
          title={t('incidents.summary.open')}
          value={String(summary.open)}
          icon={<Icon name="warning" />}
          tone={summary.open > 0 ? 'warning' : 'neutral'}
        />

        <StatCard
          title={t('incidents.summary.seriousOpen')}
          value={String(summary.seriousOpen)}
          icon={<Icon name="blocked" />}
          tone={summary.seriousOpen > 0 ? 'danger' : 'neutral'}
        />

        <StatCard
          title={t('incidents.summary.injuries')}
          value={String(summary.injuries)}
          icon={<Icon name="user" />}
          tone="neutral"
        />

        <StatCard
          title={t('incidents.summary.nearMisses')}
          value={String(summary.nearMisses)}
          icon={<Icon name="shield" />}
          tone="neutral"
        />
      </SummaryCards>

      <div className={styles.card}>
        <RecordToolbar
          idPrefix="fr18-inc"
          searchLabel={t('incidents.searchLabel')}
          searchPlaceholder={t('incidents.searchPlaceholder')}
          search={filters.search}
          onSearch={(search) => setFilters({ ...filters, search })}
          filtersOpen={showFilters}
          onToggleFilters={() => setShowFilters((v) => !v)}
          activeFilterCount={countActiveFilters({ ...filters })}
          newLabel={canReportIncident(user.role) ? t('incidents.newRecord') : undefined}
          newIcon="warning"
          onNew={() => openForm(null)}
        />

        {showFilters && (
          <IncidentFilters
            id="fr18-inc-filters"
            filters={filters}
            sites={sites}
            onChange={setFilters}
            onClear={clearFilters}
          />
        )}

        <p className={styles.note}>
          <Icon name="info" size={16} />
          {t('incidents.neverDeleted')}
        </p>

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
            role={user.role}
            onView={(i) => setViewingId(i.id)}
            onEdit={openForm}
          />
        </RecordListBody>
      </div>

      {/* Report / Edit popup. openForm() only opens it for roles allowed to create or update. */}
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
        role={user.role}
        onEdit={openForm}
        onChangeStatus={openStatusChange}
        onClose={() => setViewingId(null)}
      />

      <IncidentStatusDialog
        incident={statusTarget}
        role={user.role}
        onConfirm={(next, note) =>
          statusTarget ? actions.changeStatus(statusTarget.id, next, note) : Promise.resolve()
        }
        onClose={() => setStatusTargetId(null)}
      />
    </div>
  );
}
