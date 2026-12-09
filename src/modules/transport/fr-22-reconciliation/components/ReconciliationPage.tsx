'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';

import { useReconciliation } from '../hooks/useReconciliation';
import { useFr22T } from '../i18n/messages';
import { computeTripMetrics } from '../schemas/reconciliation.schema';
import type {
  ConfirmArrivalInput,
  DateRangeFilter,
  LogCheckpointInput,
  StatusFilterTab,
  SubmitReconciliationInput,
  TransportTrip,
  TripCheckpoint,
} from '../types/reconciliation.types';

import { CheckpointStepper } from './CheckpointStepper';
import { ConfirmArrivalDialog } from './ConfirmArrivalDialog';
import { LogCheckpointDialog } from './LogCheckpointDialog';
import styles from './ReconciliationPage.module.css';
import { ReconciliationWorkspace } from './ReconciliationWorkspace';
import { TripReceiptDialog } from './TripReceiptDialog';
import { downloadCsv, getTripBadgeDisplay } from './status';

type ActiveView = 'checkpoints' | 'reconciliation';

type PopupState =
  | { kind: 'checkpoint'; trip: TransportTrip; checkpoint: TripCheckpoint }
  | { kind: 'arrival'; trip?: TransportTrip | null }
  | { kind: 'receipt'; trip: TransportTrip }
  | null;

const STATUS_TABS: StatusFilterTab[] = [
  'ALL',
  'IN_TRANSIT',
  'ARRIVED_PENDING',
  'DISCREPANCY_FLAGGED',
  'RECONCILED_MATCHED',
];

export function ReconciliationPage() {
  const t = useFr22T();
  const { user } = useSession();
  const canEdit = usePermission('transport', 'U');

  const {
    trips,
    filteredTrips,
    selectedTrip,
    selectedTripId,
    setSelectedTripId,
    loading,
    error,
    filters,
    setFilters,
    routes,
    tabCounts,
    kpis,
    passCheckpoint,
    confirmArrival,
    toggleScan,
    submitReconcile,
  } = useReconciliation();

  const [view, setView] = useState<ActiveView>('checkpoints');
  const [popup, setPopup] = useState<PopupState>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn' | 'crit'; text: string } | null>(null);

  const inTransitTrips = trips.filter((tr) => tr.status === 'IN_TRANSIT');
  const firstAlertTrip = trips.find(
    (tr) =>
      tr.status === 'DISCREPANCY_FLAGGED' ||
      (tr.status === 'ARRIVED_PENDING' && computeTripMetrics(tr.logs).missingCount > 0),
  );

  function openReconciliation(tripId: string) {
    setSelectedTripId(tripId);
    setView('reconciliation');
  }

  async function handlePassCheckpoint(input: LogCheckpointInput) {
    const updated = await passCheckpoint(input);
    const cp = updated.checkpoints.find((c) => c.id === input.checkpointId);
    setFeedback({
      tone: 'ok',
      text: t('fr22.feedback.cpLogged', {
        checkpoint: cp?.name ?? '',
        tripCode: updated.tripCode,
      }),
    });
  }

  async function handleConfirmArrival(input: ConfirmArrivalInput) {
    const updated = await confirmArrival(input);
    setFeedback({
      tone: 'ok',
      text: t('fr22.feedback.arrived', {
        tripCode: updated.tripCode,
        mill: updated.destinationMill,
      }),
    });
  }

  async function handleSubmitReconcile(input: SubmitReconciliationInput) {
    const updated = await submitReconcile(input);
    const metrics = computeTripMetrics(updated.logs);
    if (updated.status === 'DISCREPANCY_FLAGGED') {
      setFeedback({
        tone: 'warn',
        text: t('fr22.feedback.flagged', {
          tripCode: updated.tripCode,
          missing: metrics.missingCount,
        }),
      });
    } else {
      setFeedback({
        tone: 'ok',
        text: t('fr22.feedback.matched', { tripCode: updated.tripCode }),
      });
    }
  }

  function handleExportTrips() {
    downloadCsv(
      `transport-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        t('fr22.table.tripId'),
        t('fr22.recon.vehicle'),
        t('fr22.recon.driver'),
        t('fr22.table.route'),
        t('fr22.table.permitRef'),
        t('fr22.table.logs'),
        t('fr22.table.status'),
      ],
      filteredTrips.map((tr) => {
        const m = computeTripMetrics(tr.logs);
        const badge = getTripBadgeDisplay(tr);
        return [
          tr.tripCode,
          tr.vehicleNo,
          tr.driverName,
          tr.routeLabel,
          tr.permitRef,
          `${m.loadedCount}/${m.receivedCount}`,
          t(badge.labelKey),
        ];
      }),
    );
  }

  function renderTripAction(trip: TransportTrip, fullWidth = false) {
    if (trip.status === 'IN_TRANSIT') {
      const activeCp = trip.checkpoints.find((c) => c.status === 'ACTIVE');
      if (activeCp?.kind === 'DESTINATION') {
        return canEdit ? (
          <Button
            size="sm"
            fullWidth={fullWidth}
            leftIcon={<Icon name="factory" size={14} />}
            onClick={(e) => {
              e.stopPropagation();
              setPopup({ kind: 'arrival', trip });
            }}
          >
            {t('fr22.actions.confirmArrival')}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            fullWidth={fullWidth}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedTripId(trip.id);
            }}
          >
            {t('fr22.actions.viewRoute')}
          </Button>
        );
      }
      if (activeCp && canEdit) {
        return (
          <Button
            size="sm"
            variant="secondary"
            fullWidth={fullWidth}
            leftIcon={<Icon name="mapPin" size={14} />}
            onClick={(e) => {
              e.stopPropagation();
              setPopup({ kind: 'checkpoint', trip, checkpoint: activeCp });
            }}
          >
            {t('fr22.actions.logCheckpoint')}
          </Button>
        );
      }
      return (
        <Button
          size="sm"
          variant="secondary"
          fullWidth={fullWidth}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedTripId(trip.id);
          }}
        >
          {t('fr22.actions.viewRoute')}
        </Button>
      );
    }

    if (trip.status === 'RECONCILED_MATCHED') {
      return (
        <Button
          size="sm"
          variant="secondary"
          fullWidth={fullWidth}
          leftIcon={<Icon name="file" size={14} />}
          onClick={(e) => {
            e.stopPropagation();
            setPopup({ kind: 'receipt', trip });
          }}
        >
          {t('fr22.actions.receipt')}
        </Button>
      );
    }

    return (
      <Button
        size="sm"
        variant={trip.status === 'DISCREPANCY_FLAGGED' ? 'danger' : 'primary'}
        fullWidth={fullWidth}
        onClick={(e) => {
          e.stopPropagation();
          openReconciliation(trip.id);
        }}
      >
        {t('fr22.actions.reconcile')}
      </Button>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('fr22.breadcrumb.transport') },
          { label: t('fr22.breadcrumb.title') },
        ]}
        title={t('fr22.title')}
        description={t('fr22.description')}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Icon name="download" size={16} />} onClick={handleExportTrips}>
              {t('fr22.actions.exportCsv')}
            </Button>
            {canEdit && (
              <Button
                leftIcon={<Icon name="plus" size={16} />}
                onClick={() => setPopup({ kind: 'arrival', trip: null })}
              >
                {t('fr22.actions.confirmArrival')}
              </Button>
            )}
          </>
        }
      />

      {/* Top View Switcher (Checkpoints & Arrival vs Loaded vs Received Reconciliation) */}
      <div className={styles.viewTabs} role="tablist" aria-label={t('fr22.title')}>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'checkpoints'}
          className={[styles.viewTab, view === 'checkpoints' && styles.viewTabActive].filter(Boolean).join(' ')}
          onClick={() => setView('checkpoints')}
        >
          <Icon name="truck" size={16} />
          <span>{t('fr22.view.checkpoints')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'reconciliation'}
          className={[styles.viewTab, view === 'reconciliation' && styles.viewTabActive].filter(Boolean).join(' ')}
          onClick={() => setView('reconciliation')}
        >
          <Icon name="clipboard" size={16} />
          <span>{t('fr22.view.reconciliation')}</span>
          {selectedTrip && <span className={styles.viewTabCode}>{selectedTrip.tripCode}</span>}
        </button>
      </div>

      {!canEdit && (
        <div className={styles.feedbackWrap}>
          <Callout tone="info">{t('fr22.readOnlyNotice')}</Callout>
        </div>
      )}

      <div aria-live="polite" className={styles.feedbackWrap}>
        {feedback && <Callout tone={feedback.tone}>{feedback.text}</Callout>}
      </div>

      {Boolean(error) && (
        <div className={styles.feedbackWrap}>
          <Callout tone="crit">{t('common.loadError')}</Callout>
        </div>
      )}

      {view === 'checkpoints' ? (
        <>
          {/* 4 KPI Summary Cards */}
          <section className={styles.kpiGrid} aria-label={t('fr22.view.checkpoints')}>
            <div className={styles.kpiCard}>
              <div className={styles.kpiHead}>
                <span className={styles.kpiLabel}>{t('fr22.kpi.activeTrips')}</span>
                <Icon name="truck" size={18} className={styles.kpiIcon} />
              </div>
              <div className={styles.kpiValue}>{kpis.activeInTransit}</div>
              <p className={styles.kpiSub}>{t('fr22.kpi.activeTripsHint', { count: kpis.activeInTransit })}</p>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiHead}>
                <span className={styles.kpiLabel}>{t('fr22.kpi.arrivedToday')}</span>
                <Icon name="factory" size={18} className={styles.kpiIcon} />
              </div>
              <div className={styles.kpiValue}>{kpis.arrivedToday}</div>
              <p className={styles.kpiSub}>{t('fr22.kpi.arrivedTodayHint', { pending: tabCounts.ARRIVED_PENDING })}</p>
            </div>

            <div
              className={[styles.kpiCard, kpis.discrepancyAlerts > 0 && styles.kpiCardAlert].filter(Boolean).join(' ')}
            >
              <div className={styles.kpiHead}>
                <span className={styles.kpiLabel}>{t('fr22.kpi.discrepancyAlerts')}</span>
                <Icon name="warning" size={18} className={styles.kpiIconAlert} />
              </div>
              <div className={styles.kpiValue}>{kpis.discrepancyAlerts}</div>
              <p className={styles.kpiSub}>
                {firstAlertTrip
                  ? t('fr22.kpi.discrepancyHint', { ref: firstAlertTrip.tripCode })
                  : t('fr22.kpi.discrepancyNone')}
              </p>
            </div>

            <div className={styles.kpiCard}>
              <div className={styles.kpiHead}>
                <span className={styles.kpiLabel}>{t('fr22.kpi.matched')}</span>
                <Icon name="check" size={18} className={styles.kpiIconOk} />
              </div>
              <div className={styles.kpiValue}>{kpis.matchedReconciliations}</div>
              <p className={styles.kpiSub}>{t('fr22.kpi.matchedHint', { rate: kpis.onTimeRatePct })}</p>
            </div>
          </section>

          {/* Status Filter Tabs & Search Bar */}
          <div className={styles.filterSection}>
            <div className={styles.statusPills} role="group" aria-label={t('fr22.table.status')}>
              {STATUS_TABS.map((tab) => {
                const active = filters.statusTab === tab;
                const labelKey = tab === 'ALL' ? 'fr22.tabs.all' : `fr22.tabs.${tab}`;
                return (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={active}
                    className={[
                      styles.statusPill,
                      active && styles.statusPillActive,
                      tab === 'DISCREPANCY_FLAGGED' && tabCounts[tab] > 0 && !active && styles.statusPillAlert,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setFilters((prev) => ({ ...prev, statusTab: tab }))}
                  >
                    <span>{t(labelKey)}</span>
                    <span className={styles.pillCount}>{tabCounts[tab]}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.filterControls}>
              <div className={styles.searchBox}>
                <TextField
                  label={t('common.search')}
                  icon="search"
                  placeholder={t('fr22.filter.searchPlaceholder')}
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                />
              </div>
              <SelectField
                label={t('fr22.table.route')}
                value={filters.route}
                placeholder={t('fr22.filter.allRoutes')}
                onChange={(e) => setFilters((prev) => ({ ...prev, route: e.target.value }))}
                options={routes.map((r) => ({ value: r, label: r }))}
              />
              <SelectField
                label={t('fr22.recon.arrivalTime')}
                value={filters.dateRange}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    dateRange: e.target.value as DateRangeFilter,
                  }))
                }
                options={[
                  { value: 'ALL', label: t('fr22.filter.allDates') },
                  { value: 'TODAY', label: t('fr22.filter.today') },
                  { value: 'LAST_7_DAYS', label: t('fr22.filter.last7Days') },
                ]}
              />
            </div>
          </div>

          {/* Desktop Trips Table + Mobile Cards (FR-22 M1) */}
          <div className={styles.tableCard}>
            {loading ? (
              <p className={styles.emptyState}>{t('common.loading')}</p>
            ) : filteredTrips.length === 0 ? (
              <p className={styles.emptyState}>{t('fr22.filter.empty')}</p>
            ) : (
              <>
                <div className={styles.desktopTripsWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">{t('fr22.table.tripId')}</th>
                        <th scope="col">{t('fr22.table.vehicleDriver')}</th>
                        <th scope="col">{t('fr22.table.route')}</th>
                        <th scope="col">{t('fr22.table.permitRef')}</th>
                        <th scope="col">{t('fr22.table.checkpoints')}</th>
                        <th scope="col">{t('fr22.table.logs')}</th>
                        <th scope="col">{t('fr22.table.status')}</th>
                        <th scope="col" className={styles.actionCol}>
                          {t('fr22.table.action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTrips.map((trip) => {
                        const metrics = computeTripMetrics(trip.logs);
                        const badge = getTripBadgeDisplay(trip);
                        const isSelected = selectedTrip?.id === trip.id;

                        return (
                          <tr
                            key={trip.id}
                            className={isSelected ? styles.selectedRow : undefined}
                            onClick={() => setSelectedTripId(trip.id)}
                          >
                            <th scope="row">
                              <button
                                type="button"
                                className={styles.tripRefBtn}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTripId(trip.id);
                                }}
                              >
                                {trip.tripCode}
                              </button>
                            </th>
                            <td>
                              <div className={styles.primaryCell}>
                                <span className={styles.mono}>{trip.vehicleNo}</span>
                                <span className={styles.subText}>{trip.driverName}</span>
                              </div>
                            </td>
                            <td>
                              <div className={styles.primaryCell}>
                                <span>{trip.originSite}</span>
                                <span className={styles.subText}>→ {trip.destinationMill}</span>
                              </div>
                            </td>
                            <td className={styles.mono}>{trip.permitRef}</td>
                            <td>
                              <CheckpointStepper
                                checkpoints={trip.checkpoints}
                                tripStatus={trip.status}
                                variant="compact"
                              />
                            </td>
                            <td>
                              {trip.status === 'IN_TRANSIT' ? (
                                <span className={styles.mono}>
                                  {t('fr22.table.logsInTransit', { loaded: metrics.loadedCount })}
                                </span>
                              ) : metrics.missingCount > 0 ? (
                                <span className={styles.logVariancePill}>
                                  {t('fr22.table.logsMissing', {
                                    loaded: metrics.loadedCount,
                                    received: metrics.receivedCount,
                                    missing: metrics.missingCount,
                                  })}
                                </span>
                              ) : (
                                <span className={styles.logMatchedText}>
                                  {t('fr22.table.logsMatched', {
                                    loaded: metrics.loadedCount,
                                    received: metrics.receivedCount,
                                  })}
                                </span>
                              )}
                            </td>
                            <td>
                              <Badge tone={badge.tone}>{t(badge.labelKey)}</Badge>
                            </td>
                            <td className={styles.actionCol}>{renderTripAction(trip)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Responsive Mobile Trip Cards (FR-22 M1) */}
                <div className={styles.mobileList}>
                  {filteredTrips.map((trip) => {
                    const metrics = computeTripMetrics(trip.logs);
                    const badge = getTripBadgeDisplay(trip);
                    const isSelected = selectedTrip?.id === trip.id;

                    return (
                      <article
                        key={trip.id}
                        className={[styles.mobileCard, isSelected && styles.mobileCardSelected]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => setSelectedTripId(trip.id)}
                      >
                        <div className={styles.mobileCardTop}>
                          <div>
                            <span className={styles.tripPill}>{trip.tripCode}</span>
                            <span className={styles.mobilePermit}>{trip.permitRef}</span>
                          </div>
                          <Badge tone={badge.tone}>{t(badge.labelKey)}</Badge>
                        </div>

                        <div className={styles.mobileCardMeta}>
                          <strong className={styles.mono}>
                            {trip.vehicleNo} · {trip.driverName}
                          </strong>
                          <span>{trip.routeLabel}</span>
                        </div>

                        <CheckpointStepper checkpoints={trip.checkpoints} tripStatus={trip.status} variant="compact" />

                        <div className={styles.mobileCardLogs}>
                          <span>{t('fr22.table.logs')}:</span>
                          <strong>
                            {trip.status === 'IN_TRANSIT'
                              ? t('fr22.table.logsInTransit', { loaded: metrics.loadedCount })
                              : metrics.missingCount > 0
                                ? t('fr22.table.logsMissing', {
                                    loaded: metrics.loadedCount,
                                    received: metrics.receivedCount,
                                    missing: metrics.missingCount,
                                  })
                                : t('fr22.table.logsMatched', {
                                    loaded: metrics.loadedCount,
                                    received: metrics.receivedCount,
                                  })}
                          </strong>
                        </div>

                        <div className={styles.mobileCardActions}>{renderTripAction(trip, true)}</div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Selected Trip Audit Trail & Checkpoint Timeline */}
          {selectedTrip && (
            <Card
              className={styles.trailCard}
              title={
                <div className={styles.trailHeader}>
                  <span className={styles.trailEyebrow}>{t('fr22.trail.eyebrow')}</span>
                  <div className={styles.trailTitleRow}>
                    <span>
                      {t('fr22.trail.title', {
                        tripCode: selectedTrip.tripCode,
                        vehicle: selectedTrip.vehicleNo,
                      })}
                    </span>
                    <span className={styles.permitChip}>
                      {t('fr22.trail.permit', { permit: selectedTrip.permitRef })}
                    </span>
                  </div>
                </div>
              }
              actions={
                <div className={styles.trailActions}>
                  <Badge tone={getTripBadgeDisplay(selectedTrip).tone}>
                    {t(getTripBadgeDisplay(selectedTrip).labelKey)}
                  </Badge>
                  <Button
                    variant="secondary"
                    size="sm"
                    rightIcon={<Icon name="arrowUpRight" size={14} />}
                    onClick={() => openReconciliation(selectedTrip.id)}
                  >
                    {t('fr22.trail.openReconciliation')}
                  </Button>
                </div>
              }
            >
              <CheckpointStepper
                checkpoints={selectedTrip.checkpoints}
                tripStatus={selectedTrip.status}
                variant="timeline"
                canEdit={canEdit}
                onLogCheckpoint={(cp) => setPopup({ kind: 'checkpoint', trip: selectedTrip, checkpoint: cp })}
                onConfirmArrival={() => setPopup({ kind: 'arrival', trip: selectedTrip })}
              />
            </Card>
          )}
        </>
      ) : (
        selectedTrip && (
          <ReconciliationWorkspace
            key={`${selectedTrip.id}-${selectedTripId}`}
            trip={selectedTrip}
            allTrips={trips}
            canEdit={canEdit}
            userName={user?.fullName ?? 'Transport Coordinator'}
            onSelectTrip={(id) => setSelectedTripId(id)}
            onBackToTrips={() => setView('checkpoints')}
            onToggleScan={async (tripId, logId, received) => {
              await toggleScan(tripId, logId, received, user?.fullName ?? 'Yard Scanner');
            }}
            onSubmitReconciliation={handleSubmitReconcile}
            onRequestConfirmArrival={(tr) => setPopup({ kind: 'arrival', trip: tr })}
          />
        )
      )}

      {/* Modals */}
      {popup?.kind === 'checkpoint' && (
        <LogCheckpointDialog
          trip={popup.trip}
          checkpoint={popup.checkpoint}
          defaultOfficerName={user?.fullName ?? ''}
          onClose={() => setPopup(null)}
          onConfirm={handlePassCheckpoint}
        />
      )}

      {popup?.kind === 'arrival' && (
        <ConfirmArrivalDialog
          inTransitTrips={inTransitTrips}
          initialTrip={popup.trip}
          defaultReceiver={user?.fullName ? `${user.fullName}` : 'Dilini Fernando (Yard Manager)'}
          onClose={() => setPopup(null)}
          onConfirm={handleConfirmArrival}
        />
      )}

      {popup?.kind === 'receipt' && (
        <TripReceiptDialog
          trip={popup.trip}
          onClose={() => setPopup(null)}
          onOpenReconciliation={() => {
            const id = popup.trip.id;
            setPopup(null);
            openReconciliation(id);
          }}
        />
      )}
    </div>
  );
}
