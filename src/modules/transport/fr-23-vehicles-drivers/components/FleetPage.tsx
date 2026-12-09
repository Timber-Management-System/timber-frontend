'use client';

import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useFleetManagement } from '../hooks/useFleetManagement';
import { useFr23T } from '../i18n/messages';
import {
  evaluateDriverCompliance,
  evaluateVehicleCompliance,
  formatLkr,
  isVehicleServiceDue,
  isVehicleServiceOverdue,
} from '../schemas/fleet.schema';
import type {
  DriverStatusFilter,
  FleetDriver,
  FleetTab,
  FleetVehicle,
  LogFuelInput,
  LogMaintenanceInput,
  SaveDriverInput,
  SaveVehicleInput,
  VehicleStatusFilter,
  VehicleType,
} from '../types/fleet.types';

import { DetailsDialog, type DetailsTarget } from './DetailsDialog';
import { DriverFormDialog } from './DriverFormDialog';
import styles from './FleetPage.module.css';
import { FuelMaintenanceDialog } from './FuelMaintenanceDialog';
import { VehicleFormDialog } from './VehicleFormDialog';
import { COMPLIANCE_TONE, complianceLabelArgs, downloadCsv } from './status';

type ModalState =
  | { kind: 'vehicle'; vehicle: FleetVehicle | null }
  | { kind: 'driver'; driver: FleetDriver | null }
  | { kind: 'cost'; mode: 'FUEL' | 'MAINTENANCE'; vehicleId?: string }
  | { kind: 'details'; target: DetailsTarget }
  | null;

export function FleetPage() {
  const t = useFr23T();
  const locale = useLocale();
  const canCreate = usePermission('transport', 'C');
  const canEdit = usePermission('transport', 'U');

  const {
    vehicles,
    drivers,
    fuelLogs,
    maintenanceLogs,
    loading,
    error,
    driverById,
    vehicleById,
    fuelCostByVehicle,
    expiryAlerts,
    kpis,
    handleSaveVehicle,
    handleSaveDriver,
    handleLogFuel,
    handleLogMaintenance,
    handleRenewCompliance,
  } = useFleetManagement();

  const [tab, setTab] = useState<FleetTab>('VEHICLES');
  const [modal, setModal] = useState<ModalState>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'warn' | 'crit'; text: string } | null>(null);
  const [renewingId, setRenewingId] = useState<string | null>(null);

  // Filters
  const [vehQuery, setVehQuery] = useState('');
  const [vehStatus, setVehStatus] = useState<VehicleStatusFilter>('ALL');
  const [vehType, setVehType] = useState<'' | VehicleType>('');

  const [drvQuery, setDrvQuery] = useState('');
  const [drvStatus, setDrvStatus] = useState<DriverStatusFilter>('ALL');
  const [drvPage, setDrvPage] = useState(1);
  const [drvPageSize, setDrvPageSize] = useState(5);

  const [logQuery, setLogQuery] = useState('');
  const [logVehicleId, setLogVehicleId] = useState('');

  const filteredVehicles = useMemo(() => {
    const q = vehQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      const comp = evaluateVehicleCompliance(v);
      if (vehStatus === 'EXPIRING_SOON') {
        if (comp.state === 'VALID') return false;
      } else if (vehStatus !== 'ALL' && v.status !== vehStatus) {
        return false;
      }
      if (vehType && v.vehicleType !== vehType) return false;
      if (q) {
        const drv = v.assignedDriverId ? driverById.get(v.assignedDriverId) : undefined;
        const hay = [v.regNo, v.depotLocation, v.capacityLabel, drv?.fullName ?? '', drv?.licenceNo ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vehicles, vehQuery, vehStatus, vehType, driverById]);

  const filteredDrivers = useMemo(() => {
    const q = drvQuery.trim().toLowerCase();
    return drivers.filter((d) => {
      const comp = evaluateDriverCompliance(d);
      if (drvStatus === 'VALID' || drvStatus === 'EXPIRING_SOON' || drvStatus === 'EXPIRED') {
        if (comp.state !== drvStatus) return false;
      } else if (drvStatus !== 'ALL' && d.dutyStatus !== drvStatus) {
        return false;
      }
      if (q) {
        const veh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : undefined;
        const hay = [d.driverCode, d.fullName, d.licenceNo, veh?.regNo ?? ''].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [drivers, drvQuery, drvStatus, vehicleById]);

  const drvTotalPages = Math.max(1, Math.ceil(filteredDrivers.length / drvPageSize));
  const safeDrvPage = Math.min(drvPage, drvTotalPages);
  const pagedDrivers = filteredDrivers.slice((safeDrvPage - 1) * drvPageSize, safeDrvPage * drvPageSize);
  const drvFrom = filteredDrivers.length === 0 ? 0 : (safeDrvPage - 1) * drvPageSize + 1;
  const drvTo = Math.min(safeDrvPage * drvPageSize, filteredDrivers.length);

  const filteredMaintLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return maintenanceLogs.filter((m) => {
      if (logVehicleId && m.vehicleId !== logVehicleId) return false;
      if (q) {
        const veh = vehicleById.get(m.vehicleId);
        const hay = [veh?.regNo ?? '', m.workshopInvoiceNo, m.description, m.serviceType].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [maintenanceLogs, logQuery, logVehicleId, vehicleById]);

  const filteredFuelLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return fuelLogs.filter((f) => {
      if (logVehicleId && f.vehicleId !== logVehicleId) return false;
      if (q) {
        const veh = vehicleById.get(f.vehicleId);
        const drv = f.driverId ? driverById.get(f.driverId) : undefined;
        const hay = [veh?.regNo ?? '', drv?.fullName ?? '', f.tripRef ?? '', f.stationNotes].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fuelLogs, logQuery, logVehicleId, vehicleById, driverById]);

  const combinedExpenses = useMemo(() => {
    const items = [
      ...fuelLogs.map((f) => ({
        id: f.id,
        kind: 'FUEL' as const,
        date: f.date,
        recordedAt: f.recordedAt,
        vehicleId: f.vehicleId,
        driverId: f.driverId,
        summary: `${f.liters}L Diesel`,
        detail: f.tripRef ? `Linked to ${f.tripRef}` : f.stationNotes,
        costLkr: f.totalCostLkr,
        fuelRecord: f,
      })),
      ...maintenanceLogs.map((m) => ({
        id: m.id,
        kind: 'SERVICE' as const,
        date: m.date,
        recordedAt: m.recordedAt,
        vehicleId: m.vehicleId,
        driverId: m.driverId,
        summary: m.description,
        detail: m.workshopInvoiceNo,
        costLkr: m.costLkr,
        maintRecord: m,
      })),
    ];
    return items.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 6);
  }, [fuelLogs, maintenanceLogs]);

  async function onSaveVehicle(input: SaveVehicleInput) {
    await handleSaveVehicle(input);
    setFeedback({
      tone: 'ok',
      text: t('fr23.feedback.vehicleSaved', { regNo: input.regNo.trim().toUpperCase() }),
    });
  }

  async function onSaveDriver(input: SaveDriverInput) {
    const next = await handleSaveDriver(input);
    const saved =
      next.drivers.find((d) => d.id === input.id) ??
      next.drivers.find((d) => d.licenceNo === input.licenceNo.trim().toUpperCase());
    setFeedback({
      tone: 'ok',
      text: t('fr23.feedback.driverSaved', {
        name: input.fullName.trim(),
        code: saved?.driverCode ?? '',
      }),
    });
  }

  async function onLogFuel(input: LogFuelInput) {
    await handleLogFuel(input);
    const veh = vehicleById.get(input.vehicleId);
    setFeedback({
      tone: 'ok',
      text: t('fr23.feedback.fuelLogged', {
        liters: input.liters,
        cost: formatLkr(Number(input.totalCostLkr)),
        regNo: veh?.regNo ?? '',
      }),
    });
  }

  async function onLogMaint(input: LogMaintenanceInput) {
    await handleLogMaintenance(input);
    const veh = vehicleById.get(input.vehicleId);
    setFeedback({
      tone: 'ok',
      text: t('fr23.feedback.maintLogged', {
        cost: formatLkr(Number(input.costLkr)),
        regNo: veh?.regNo ?? '',
      }),
    });
  }

  async function onQuickRenew(kind: 'VEHICLE' | 'DRIVER', targetId: string, label: string) {
    setRenewingId(targetId);
    try {
      await handleRenewCompliance(kind, targetId);
      setFeedback({ tone: 'ok', text: t('fr23.feedback.renewed', { label }) });
    } finally {
      setRenewingId(null);
    }
  }

  function handleExportCsv() {
    if (tab === 'DRIVERS') {
      downloadCsv(
        `fleet-drivers-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          t('fr23.drivers.col.idName'),
          t('fr23.drivers.col.licence'),
          t('fr23.drivers.col.expiry'),
          t('fr23.drivers.col.vehicle'),
          t('fr23.drivers.col.status'),
        ],
        filteredDrivers.map((d) => {
          const veh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : undefined;
          const comp = evaluateDriverCompliance(d);
          const lbl = complianceLabelArgs(comp.state, comp.daysRemaining);
          return [
            `${d.driverCode} · ${d.fullName}`,
            `${d.licenceNo} (${t(`fr23.licenceClass.${d.licenceClass}`)})`,
            d.licenceExpiry,
            veh ? veh.regNo : t('fr23.col.unassigned'),
            t(lbl.key, lbl.params),
          ];
        }),
      );
      return;
    }

    if (tab === 'FUEL') {
      downloadCsv(
        `fleet-fuel-records-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          t('fr23.recentFuel.col.date'),
          t('fr23.recentFuel.col.vehicle'),
          t('fr23.recentFuel.col.tripRef'),
          t('fr23.fuel.col.odometer'),
          t('fr23.recentFuel.col.liters'),
          t('fr23.fuel.col.unitPrice'),
          t('fr23.fuel.col.efficiency'),
          t('fr23.recentFuel.col.cost'),
          t('fr23.fuel.col.station'),
        ],
        filteredFuelLogs.map((f) => {
          const veh = vehicleById.get(f.vehicleId);
          return [
            f.date,
            veh?.regNo ?? f.vehicleId,
            f.tripRef ?? 'YARD-REFUEL',
            `${f.odometerKm} km`,
            `${f.liters} L`,
            `Rs. ${f.unitPriceLkr.toFixed(2)}`,
            f.efficiencyKmPerL > 0 ? `${f.efficiencyKmPerL} km/L` : '—',
            `Rs. ${f.totalCostLkr}`,
            f.stationNotes,
          ];
        }),
      );
      return;
    }

    if (tab === 'MAINTENANCE') {
      downloadCsv(
        `fleet-maintenance-logs-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          t('fr23.expense.col.date'),
          t('fr23.recentFuel.col.vehicle'),
          t('fr23.maint.col.type'),
          t('fr23.maint.col.odometer'),
          t('fr23.maint.col.invoice'),
          t('fr23.maint.col.cost'),
        ],
        filteredMaintLogs.map((m) => {
          const veh = vehicleById.get(m.vehicleId);
          return [
            m.date,
            veh?.regNo ?? m.vehicleId,
            t(`fr23.serviceType.${m.serviceType}`),
            `${m.odometerKm} / Due ${m.nextServiceDueKm} km`,
            m.workshopInvoiceNo,
            `Rs. ${m.costLkr}`,
          ];
        }),
      );
      return;
    }

    downloadCsv(
      `fleet-vehicles-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        t('fr23.col.regNo'),
        t('fr23.col.typeCapacity'),
        t('fr23.col.assignedDriver'),
        t('fr23.col.revInsExpiry'),
        t('fr23.col.serviceDue'),
        t('fr23.col.fuelMonth'),
      ],
      filteredVehicles.map((v) => {
        const drv = v.assignedDriverId ? driverById.get(v.assignedDriverId) : undefined;
        const comp = evaluateVehicleCompliance(v);
        return [
          v.regNo,
          `${t(`fr23.vehicleType.${v.vehicleType}`)} (${v.capacityLabel})`,
          drv ? `${drv.fullName} · ${drv.licenceNo}` : t('fr23.col.unassigned'),
          comp.earliestDate,
          `${v.currentOdometerKm} / Due ${v.nextServiceDueKm} km`,
          `Rs. ${fuelCostByVehicle.get(v.id) ?? 0}`,
        ];
      }),
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('fr23.breadcrumb.transport') },
          { label: t('fr23.breadcrumb.fleet') },
        ]}
        title={t('fr23.title')}
        description={t('fr23.description')}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Icon name="download" size={16} />} onClick={handleExportCsv}>
              {t('fr23.actions.exportCsv')}
            </Button>
            {(canCreate || canEdit) && (
              <>
                <Button
                  variant="secondary"
                  leftIcon={<Icon name="wallet" size={16} />}
                  onClick={() => setModal({ kind: 'cost', mode: 'FUEL' })}
                >
                  {t('fr23.actions.logFuelMaint')}
                </Button>
                <Button
                  variant="secondary"
                  leftIcon={<Icon name="user" size={16} />}
                  onClick={() => setModal({ kind: 'driver', driver: null })}
                >
                  {t('fr23.actions.addDriver')}
                </Button>
                <Button
                  leftIcon={<Icon name="plus" size={16} />}
                  onClick={() => setModal({ kind: 'vehicle', vehicle: null })}
                >
                  {t('fr23.actions.registerVehicle')}
                </Button>
              </>
            )}
          </>
        }
      />

      {!canEdit && (
        <div className={styles.feedbackWrap}>
          <Callout tone="info">{t('fr23.readOnlyNotice')}</Callout>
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

      {/* 4 KPI Summary Cards */}
      <section className={styles.kpiGrid} aria-label={t('fr23.title')}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiHead}>
            <span className={styles.kpiLabel}>{t('fr23.kpi.totalVehicles')}</span>
            <Icon name="truck" size={18} className={styles.kpiIcon} />
          </div>
          <div className={styles.kpiValue}>{kpis.totalVehicles}</div>
          <p className={styles.kpiSub}>
            {t('fr23.kpi.totalVehiclesSub', {
              active: kpis.activeVehicles,
              workshop: kpis.workshopVehicles,
            })}
          </p>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiHead}>
            <span className={styles.kpiLabel}>{t('fr23.kpi.registeredDrivers')}</span>
            <Icon name="users" size={18} className={styles.kpiIcon} />
          </div>
          <div className={styles.kpiValue}>{kpis.totalDrivers}</div>
          <p className={styles.kpiSub}>
            {t('fr23.kpi.registeredDriversSub', {
              onDuty: kpis.onDutyDrivers,
              standby: kpis.totalDrivers - kpis.onDutyDrivers,
            })}
          </p>
        </div>

        <div
          className={[styles.kpiCard, kpis.expiringLicencesCount > 0 && styles.kpiCardAlert].filter(Boolean).join(' ')}
        >
          <div className={styles.kpiHead}>
            <span className={styles.kpiLabel}>{t('fr23.kpi.expiringLicences')}</span>
            <Icon name="warning" size={18} className={styles.kpiIconAlert} />
          </div>
          <div className={styles.kpiValue}>{kpis.expiringLicencesCount}</div>
          <p className={styles.kpiSub}>{t('fr23.kpi.expiringLicencesSub')}</p>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiHead}>
            <span className={styles.kpiLabel}>{t('fr23.kpi.monthlySpend')}</span>
            <Icon name="wallet" size={18} className={styles.kpiIcon} />
          </div>
          <div className={styles.kpiValue}>{formatLkr(kpis.monthlyTotalLkr)}</div>
          <p className={styles.kpiSub}>
            {t('fr23.kpi.monthlySpendSub', {
              fuel: formatLkr(kpis.monthlyFuelLkr),
              maint: formatLkr(kpis.monthlyMaintenanceLkr),
            })}
          </p>
        </div>
      </section>

      {/* 4 Sub-Navigation Tabs + Filters Bar */}
      <div className={styles.toolbarRow}>
        <div className={styles.tabsGroup} role="tablist" aria-label={t('fr23.title')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'VEHICLES'}
            className={[styles.tabBtn, tab === 'VEHICLES' && styles.tabBtnActive].filter(Boolean).join(' ')}
            onClick={() => setTab('VEHICLES')}
          >
            <span>{t('fr23.tabs.vehicles')}</span>
            <span className={styles.tabCount}>{vehicles.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'DRIVERS'}
            className={[styles.tabBtn, tab === 'DRIVERS' && styles.tabBtnActive].filter(Boolean).join(' ')}
            onClick={() => setTab('DRIVERS')}
          >
            <span>{t('fr23.tabs.drivers')}</span>
            <span className={styles.tabCount}>{drivers.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'MAINTENANCE'}
            className={[styles.tabBtn, tab === 'MAINTENANCE' && styles.tabBtnActive].filter(Boolean).join(' ')}
            onClick={() => setTab('MAINTENANCE')}
          >
            <span>{t('fr23.tabs.maintenance')}</span>
            <span className={styles.tabCount}>{maintenanceLogs.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'FUEL'}
            className={[styles.tabBtn, tab === 'FUEL' && styles.tabBtnActive].filter(Boolean).join(' ')}
            onClick={() => setTab('FUEL')}
          >
            <span>{t('fr23.tabs.fuel')}</span>
            <span className={styles.tabCount}>{fuelLogs.length}</span>
          </button>
        </div>

        {/* Context-sensitive filters */}
        {tab === 'VEHICLES' && (
          <div className={styles.filtersRow}>
            <div className={styles.searchField}>
              <TextField
                label={t('common.search')}
                icon="search"
                placeholder={t('fr23.filter.vehiclesPlaceholder')}
                value={vehQuery}
                onChange={(e) => setVehQuery(e.target.value)}
              />
            </div>
            <SelectField
              label={t('fr23.drivers.col.status')}
              value={vehStatus}
              onChange={(e) => setVehStatus(e.target.value as VehicleStatusFilter)}
              options={[
                { value: 'ALL', label: t('fr23.filter.allStatuses') },
                { value: 'ACTIVE', label: t('fr23.vehicleStatus.ACTIVE') },
                { value: 'IN_WORKSHOP', label: t('fr23.vehicleStatus.IN_WORKSHOP') },
                { value: 'STANDBY', label: t('fr23.vehicleStatus.STANDBY') },
                { value: 'EXPIRING_SOON', label: t('fr23.kpi.expiringLicences') },
              ]}
            />
            <SelectField
              label={t('fr23.modal.vehicle.type')}
              value={vehType}
              placeholder={t('fr23.filter.allTypes')}
              onChange={(e) => setVehType(e.target.value as '' | VehicleType)}
              options={[
                { value: 'HEAVY_TIMBER_LORRY', label: t('fr23.vehicleType.HEAVY_TIMBER_LORRY') },
                { value: 'FLATBED_TRUCK', label: t('fr23.vehicleType.FLATBED_TRUCK') },
                { value: 'TRACTOR_TRAILER', label: t('fr23.vehicleType.TRACTOR_TRAILER') },
                { value: 'CRANE_LOADER_TRUCK', label: t('fr23.vehicleType.CRANE_LOADER_TRUCK') },
              ]}
            />
          </div>
        )}

        {tab === 'DRIVERS' && (
          <div className={styles.filtersRow2}>
            <div className={styles.searchField}>
              <TextField
                label={t('common.search')}
                icon="search"
                placeholder={t('fr23.filter.driversPlaceholder')}
                value={drvQuery}
                onChange={(e) => {
                  setDrvQuery(e.target.value);
                  setDrvPage(1);
                }}
              />
            </div>
            <SelectField
              label={t('fr23.drivers.col.status')}
              value={drvStatus}
              onChange={(e) => {
                setDrvStatus(e.target.value as DriverStatusFilter);
                setDrvPage(1);
              }}
              options={[
                { value: 'ALL', label: t('fr23.filter.allStatuses') },
                { value: 'VALID', label: t('fr23.compliance.VALID') },
                { value: 'EXPIRING_SOON', label: t('fr23.kpi.expiringLicences') },
                { value: 'ON_DUTY', label: t('fr23.dutyStatus.ON_DUTY') },
                { value: 'STANDBY', label: t('fr23.dutyStatus.STANDBY') },
              ]}
            />
          </div>
        )}

        {(tab === 'MAINTENANCE' || tab === 'FUEL') && (
          <div className={styles.filtersRow2}>
            <div className={styles.searchField}>
              <TextField
                label={t('common.search')}
                icon="search"
                placeholder={t('fr23.filter.logsPlaceholder')}
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
              />
            </div>
            <SelectField
              label={t('fr23.recentFuel.col.vehicle')}
              value={logVehicleId}
              placeholder={t('fr23.filter.allVehicles')}
              onChange={(e) => setLogVehicleId(e.target.value)}
              options={vehicles.map((v) => ({
                value: v.id,
                label: `${v.regNo} (${t(`fr23.vehicleType.${v.vehicleType}`)})`,
              }))}
            />
          </div>
        )}
      </div>

      {/* TAB 1: VEHICLES (Wireframe D1) */}
      {tab === 'VEHICLES' && (
        <>
          <div className={styles.tableCard}>
            {loading ? (
              <p className={styles.emptyState}>{t('common.loading')}</p>
            ) : filteredVehicles.length === 0 ? (
              <p className={styles.emptyState}>{t('fr23.filter.emptyVehicles')}</p>
            ) : (
              <>
                <div className={styles.desktopTableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">{t('fr23.col.regNo')}</th>
                        <th scope="col">{t('fr23.col.typeCapacity')}</th>
                        <th scope="col">{t('fr23.col.assignedDriver')}</th>
                        <th scope="col">{t('fr23.col.revInsExpiry')}</th>
                        <th scope="col">{t('fr23.col.serviceDue')}</th>
                        <th scope="col" className={styles.num}>
                          {t('fr23.col.fuelMonth')}
                        </th>
                        <th scope="col" className={styles.actionCol}>
                          {t('fr23.col.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVehicles.map((v) => {
                        const drv = v.assignedDriverId ? driverById.get(v.assignedDriverId) : undefined;
                        const comp = evaluateVehicleCompliance(v);
                        const compLbl = complianceLabelArgs(comp.state, comp.daysRemaining);
                        const overdue = isVehicleServiceOverdue(v);
                        const approaching = isVehicleServiceDue(v);
                        const fuelTotal = fuelCostByVehicle.get(v.id) ?? 0;

                        return (
                          <tr key={v.id}>
                            <th scope="row">
                              <button
                                type="button"
                                className={styles.refBtn}
                                onClick={() =>
                                  setModal({
                                    kind: 'details',
                                    target: { kind: 'VEHICLE', vehicle: v },
                                  })
                                }
                              >
                                {v.regNo}
                              </button>
                            </th>
                            <td>
                              <div className={styles.cellStack}>
                                <strong>{t(`fr23.vehicleType.${v.vehicleType}`)}</strong>
                                <span className={styles.subText}>{v.capacityLabel}</span>
                              </div>
                            </td>
                            <td>
                              {drv ? (
                                <div className={styles.cellStack}>
                                  <span>{drv.fullName}</span>
                                  <span className={styles.monoSub}>{drv.licenceNo}</span>
                                </div>
                              ) : (
                                <span className={styles.mutedItalic}>{t('fr23.col.unassigned')}</span>
                              )}
                            </td>
                            <td>
                              <div className={styles.expiryCell}>
                                <span>{formatDate(comp.earliestDate, locale)}</span>
                                <Badge tone={COMPLIANCE_TONE[comp.state]}>{t(compLbl.key, compLbl.params)}</Badge>
                              </div>
                            </td>
                            <td>
                              {v.status === 'IN_WORKSHOP' ? (
                                <div className={styles.expiryCell}>
                                  <Badge tone="crit">{t('fr23.vehicleStatus.IN_WORKSHOP')}</Badge>
                                  <span className={styles.subText}>
                                    {overdue
                                      ? t('fr23.col.serviceOverdue')
                                      : `${v.currentOdometerKm.toLocaleString()} km`}
                                  </span>
                                </div>
                              ) : (
                                <div className={styles.cellStack}>
                                  <span className={styles.mono}>
                                    {t('fr23.col.serviceDueKm', {
                                      current: v.currentOdometerKm.toLocaleString(),
                                      due: v.nextServiceDueKm.toLocaleString(),
                                    })}
                                  </span>
                                  {(overdue || approaching) && (
                                    <span className={styles.warnSub}>
                                      {overdue ? t('fr23.col.serviceOverdue') : t('fr23.col.serviceApproaching')}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className={styles.num}>{formatLkr(fuelTotal)}</td>
                            <td className={styles.actionCol}>
                              <div className={styles.inlineActions}>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    setModal({
                                      kind: 'details',
                                      target: { kind: 'VEHICLE', vehicle: v },
                                    })
                                  }
                                >
                                  {t('fr23.actions.viewDetails')}
                                </Button>
                                {canEdit && (
                                  <Button
                                    variant={v.status === 'IN_WORKSHOP' ? 'danger' : 'secondary'}
                                    size="sm"
                                    onClick={() =>
                                      setModal({
                                        kind: 'cost',
                                        mode: v.status === 'IN_WORKSHOP' ? 'MAINTENANCE' : 'FUEL',
                                        vehicleId: v.id,
                                      })
                                    }
                                  >
                                    {v.status === 'IN_WORKSHOP' ? t('fr23.actions.service') : t('fr23.actions.logFuel')}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className={styles.mobileCardList}>
                  {filteredVehicles.map((v) => {
                    const drv = v.assignedDriverId ? driverById.get(v.assignedDriverId) : undefined;
                    const comp = evaluateVehicleCompliance(v);
                    const compLbl = complianceLabelArgs(comp.state, comp.daysRemaining);
                    const fuelTotal = fuelCostByVehicle.get(v.id) ?? 0;

                    return (
                      <article key={v.id} className={styles.mobileCard}>
                        <div className={styles.mobileCardTop}>
                          <strong className={styles.mono}>{v.regNo}</strong>
                          <Badge tone={COMPLIANCE_TONE[comp.state]}>{t(compLbl.key, compLbl.params)}</Badge>
                        </div>
                        <div className={styles.cellStack}>
                          <span>
                            {t(`fr23.vehicleType.${v.vehicleType}`)} · {v.capacityLabel}
                          </span>
                          <span className={styles.subText}>
                            {drv ? `${drv.fullName} · ${drv.licenceNo}` : t('fr23.col.unassigned')}
                          </span>
                        </div>
                        <div className={styles.mobileMetaBox}>
                          <span>
                            {v.currentOdometerKm.toLocaleString()} / {v.nextServiceDueKm.toLocaleString()} km
                          </span>
                          <strong className={styles.mono}>{formatLkr(fuelTotal)}</strong>
                        </div>
                        <div className={styles.mobileCardActions}>
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            onClick={() =>
                              setModal({
                                kind: 'details',
                                target: { kind: 'VEHICLE', vehicle: v },
                              })
                            }
                          >
                            {t('fr23.actions.viewDetails')}
                          </Button>
                          {canEdit && (
                            <Button
                              size="sm"
                              fullWidth
                              onClick={() =>
                                setModal({
                                  kind: 'cost',
                                  mode: v.status === 'IN_WORKSHOP' ? 'MAINTENANCE' : 'FUEL',
                                  vehicleId: v.id,
                                })
                              }
                            >
                              {v.status === 'IN_WORKSHOP' ? t('fr23.actions.service') : t('fr23.actions.logFuel')}
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Bottom 2-column cards: Recent Fuel Log + Expiry Alerts */}
          <div className={styles.bottomSplit}>
            <Card
              flush
              title={t('fr23.recentFuel.title')}
              actions={
                canEdit && (
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Icon name="plus" size={14} />}
                    onClick={() => setModal({ kind: 'cost', mode: 'FUEL' })}
                  >
                    {t('fr23.actions.logFuel')}
                  </Button>
                )
              }
            >
              <div className={styles.tableWrap}>
                <table className={styles.innerTable}>
                  <thead>
                    <tr>
                      <th scope="col">{t('fr23.recentFuel.col.date')}</th>
                      <th scope="col">{t('fr23.recentFuel.col.vehicle')}</th>
                      <th scope="col">{t('fr23.recentFuel.col.tripRef')}</th>
                      <th scope="col" className={styles.num}>
                        {t('fr23.recentFuel.col.liters')}
                      </th>
                      <th scope="col" className={styles.num}>
                        {t('fr23.recentFuel.col.cost')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {fuelLogs.slice(0, 5).map((f) => {
                      const veh = vehicleById.get(f.vehicleId);
                      return (
                        <tr
                          key={f.id}
                          className={styles.clickableRow}
                          onClick={() => setModal({ kind: 'details', target: { kind: 'FUEL', record: f } })}
                        >
                          <td>{formatDate(f.date, locale)}</td>
                          <td className={styles.mono}>{veh?.regNo ?? f.vehicleId}</td>
                          <td className={styles.mono}>{f.tripRef ?? 'YARD'}</td>
                          <td className={styles.num}>{f.liters} L</td>
                          <td className={styles.num}>{formatLkr(f.totalCostLkr)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card
              title={
                <span className={styles.alertHeading}>
                  <span className={styles.alertDot} aria-hidden="true" />
                  <span>{t('fr23.alerts.title', { count: expiryAlerts.length })}</span>
                </span>
              }
              actions={expiryAlerts.length > 0 && <Badge tone="crit">{t('fr23.alerts.priority')}</Badge>}
            >
              {expiryAlerts.length === 0 ? (
                <Callout tone="ok">{t('fr23.alerts.empty')}</Callout>
              ) : (
                <div className={styles.alertsList}>
                  {expiryAlerts.map((alert) => {
                    const absDays = Math.abs(alert.daysRemaining);
                    let desc = '';
                    if (alert.kind === 'VEHICLE') {
                      const veh = vehicleById.get(alert.targetId);
                      const comp = veh ? evaluateVehicleCompliance(veh) : null;
                      if (comp?.trigger === 'INSURANCE') {
                        desc =
                          alert.daysRemaining < 0
                            ? t('fr23.alerts.vehicleInsExpired', {
                                days: absDays,
                                depot: alert.subtitle,
                              })
                            : t('fr23.alerts.vehicleInsSub', {
                                days: alert.daysRemaining,
                                depot: alert.subtitle,
                              });
                      } else {
                        desc =
                          alert.daysRemaining < 0
                            ? t('fr23.alerts.vehicleRevExpired', {
                                days: absDays,
                                depot: alert.subtitle,
                              })
                            : t('fr23.alerts.vehicleRevSub', {
                                days: alert.daysRemaining,
                                depot: alert.subtitle,
                              });
                      }
                    } else {
                      desc =
                        alert.daysRemaining < 0
                          ? t('fr23.alerts.driverExpired', { days: absDays })
                          : t('fr23.alerts.driverSub', { days: alert.daysRemaining });
                    }

                    return (
                      <div key={alert.id} className={styles.alertBox}>
                        <div className={styles.alertText}>
                          <strong>
                            {alert.kind === 'VEHICLE'
                              ? t('fr23.alerts.vehicleTitle', { regNo: alert.title })
                              : t('fr23.alerts.driverTitle', {
                                  name: alert.title.split(' (')[0],
                                  licence: alert.title.match(/\(([^)]+)\)/)?.[1] ?? '',
                                })}
                          </strong>
                          <p>{desc}</p>
                        </div>
                        {canEdit && (
                          <div className={styles.alertActions}>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                if (alert.kind === 'VEHICLE') {
                                  const veh = vehicleById.get(alert.targetId);
                                  if (veh) setModal({ kind: 'vehicle', vehicle: veh });
                                } else {
                                  const drv = driverById.get(alert.targetId);
                                  if (drv) setModal({ kind: 'driver', driver: drv });
                                }
                              }}
                            >
                              {t('fr23.actions.renewUpdate')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              loading={renewingId === alert.targetId}
                              onClick={() => void onQuickRenew(alert.kind, alert.targetId, alert.title)}
                            >
                              {t('fr23.actions.uploadRenewal')}
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {/* TAB 2: DRIVERS (Wireframe D2) */}
      {tab === 'DRIVERS' && (
        <div className={styles.stackCol}>
          <Card
            flush
            title={t('fr23.drivers.sectionTitle')}
            actions={<span className={styles.subText}>{t('fr23.drivers.sectionSub', { count: drivers.length })}</span>}
          >
            {filteredDrivers.length === 0 ? (
              <p className={styles.emptyState}>{t('fr23.filter.emptyDrivers')}</p>
            ) : (
              <>
                <div className={styles.desktopTableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">{t('fr23.drivers.col.idName')}</th>
                        <th scope="col">{t('fr23.drivers.col.licence')}</th>
                        <th scope="col">{t('fr23.drivers.col.expiry')}</th>
                        <th scope="col">{t('fr23.drivers.col.vehicle')}</th>
                        <th scope="col">{t('fr23.drivers.col.status')}</th>
                        <th scope="col" className={styles.actionCol}>
                          {t('fr23.col.actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedDrivers.map((d) => {
                        const veh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : undefined;
                        const comp = evaluateDriverCompliance(d);
                        const lbl = complianceLabelArgs(comp.state, comp.daysRemaining);

                        return (
                          <tr key={d.id}>
                            <th scope="row">
                              <div className={styles.cellStack}>
                                <span className={styles.mono}>{d.driverCode}</span>
                                <span>{d.fullName}</span>
                              </div>
                            </th>
                            <td>
                              <div className={styles.cellStack}>
                                <span className={styles.mono}>{d.licenceNo}</span>
                                <span className={styles.subText}>{t(`fr23.licenceClass.${d.licenceClass}`)}</span>
                              </div>
                            </td>
                            <td>{formatDate(d.licenceExpiry, locale)}</td>
                            <td>
                              {veh ? (
                                <div className={styles.cellStack}>
                                  <strong className={styles.mono}>{veh.regNo}</strong>
                                  <span className={styles.subText}>
                                    {veh.capacityLabel} · {veh.depotLocation}
                                  </span>
                                </div>
                              ) : (
                                <div className={styles.cellStack}>
                                  <span className={styles.mutedItalic}>{t('fr23.col.unassigned')}</span>
                                  <span className={styles.subText}>{t('fr23.drivers.availablePool')}</span>
                                </div>
                              )}
                            </td>
                            <td>
                              <Badge tone={COMPLIANCE_TONE[comp.state]}>{t(lbl.key, lbl.params)}</Badge>
                            </td>
                            <td className={styles.actionCol}>
                              {canEdit && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setModal({ kind: 'driver', driver: d })}
                                >
                                  {t('fr23.actions.editRenew')}
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Driver Cards */}
                <div className={styles.mobileCardList}>
                  {pagedDrivers.map((d) => {
                    const veh = d.assignedVehicleId ? vehicleById.get(d.assignedVehicleId) : undefined;
                    const comp = evaluateDriverCompliance(d);
                    const lbl = complianceLabelArgs(comp.state, comp.daysRemaining);

                    return (
                      <article key={d.id} className={styles.mobileCard}>
                        <div className={styles.mobileCardTop}>
                          <strong>
                            {d.driverCode} · {d.fullName}
                          </strong>
                          <Badge tone={COMPLIANCE_TONE[comp.state]}>{t(lbl.key, lbl.params)}</Badge>
                        </div>
                        <div className={styles.cellStack}>
                          <span className={styles.mono}>
                            {d.licenceNo} · {t(`fr23.licenceClass.${d.licenceClass}`)}
                          </span>
                          <span className={styles.subText}>
                            {t('fr23.drivers.col.expiry')}: {formatDate(d.licenceExpiry, locale)}
                          </span>
                          <span className={styles.subText}>{veh ? veh.regNo : t('fr23.col.unassigned')}</span>
                        </div>
                        {canEdit && (
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            onClick={() => setModal({ kind: 'driver', driver: d })}
                          >
                            {t('fr23.actions.editRenew')}
                          </Button>
                        )}
                      </article>
                    );
                  })}
                </div>

                <div className={styles.pager}>
                  <span>
                    {t('fr23.drivers.showing', {
                      from: drvFrom,
                      to: drvTo,
                      total: filteredDrivers.length,
                    })}
                  </span>
                  <div className={styles.pagerRight}>
                    <label className={styles.rowsPerPage}>
                      <span>{t('fr23.drivers.rowsPerPage')}</span>
                      <select
                        value={drvPageSize}
                        onChange={(e) => {
                          setDrvPageSize(Number(e.target.value));
                          setDrvPage(1);
                        }}
                        className={styles.pageSizeSelect}
                      >
                        <option value={5}>5</option>
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                      </select>
                    </label>
                    <nav className={styles.pageBtns} aria-label={t('common.pagination')}>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={safeDrvPage <= 1}
                        onClick={() => setDrvPage((p) => Math.max(1, p - 1))}
                      >
                        {t('common.prev')}
                      </Button>
                      {Array.from({ length: drvTotalPages }, (_, i) => i + 1).map((p) => (
                        <Button
                          key={p}
                          variant={p === safeDrvPage ? 'primary' : 'ghost'}
                          size="sm"
                          aria-current={p === safeDrvPage ? 'page' : undefined}
                          onClick={() => setDrvPage(p)}
                        >
                          {p}
                        </Button>
                      ))}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={safeDrvPage >= drvTotalPages}
                        onClick={() => setDrvPage((p) => Math.min(drvTotalPages, p + 1))}
                      >
                        {t('common.next')}
                      </Button>
                    </nav>
                  </div>
                </div>
              </>
            )}
          </Card>

          {/* Recent Vehicle Maintenance & Fuel Expense Logs */}
          <Card
            flush
            title={t('fr23.expense.title')}
            subtitle={t('fr23.expense.subtitle')}
            actions={
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<Icon name="arrowUpRight" size={14} />}
                onClick={() => setTab('FUEL')}
              >
                {t('fr23.actions.viewAllLogs')}
              </Button>
            }
          >
            <div className={styles.tableWrap}>
              <table className={styles.innerTable}>
                <thead>
                  <tr>
                    <th scope="col">{t('fr23.expense.col.date')}</th>
                    <th scope="col">{t('fr23.expense.col.vehicleDriver')}</th>
                    <th scope="col">{t('fr23.expense.col.category')}</th>
                    <th scope="col">{t('fr23.expense.col.details')}</th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.expense.col.cost')}
                    </th>
                    <th scope="col">{t('fr23.expense.col.status')}</th>
                    <th scope="col" className={styles.actionCol}>
                      {t('fr23.col.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {combinedExpenses.map((row) => {
                    const veh = vehicleById.get(row.vehicleId);
                    const drv = row.driverId ? driverById.get(row.driverId) : undefined;
                    return (
                      <tr key={row.id}>
                        <td>{formatDate(row.date, locale)}</td>
                        <td>
                          <div className={styles.cellStack}>
                            <strong className={styles.mono}>{veh?.regNo ?? row.vehicleId}</strong>
                            <span className={styles.subText}>{drv?.fullName ?? '—'}</span>
                          </div>
                        </td>
                        <td>
                          <Badge tone={row.kind === 'FUEL' ? 'neutral' : 'warn'}>
                            {t(`fr23.expense.cat.${row.kind}`)}
                          </Badge>
                        </td>
                        <td>
                          <div className={styles.cellStack}>
                            <span>{row.summary}</span>
                            <span className={styles.subText}>{row.detail}</span>
                          </div>
                        </td>
                        <td className={styles.num}>{formatLkr(row.costLkr)}</td>
                        <td>
                          <Badge tone="ok">{t('fr23.expense.verified')}</Badge>
                        </td>
                        <td className={styles.actionCol}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setModal({
                                kind: 'details',
                                target:
                                  row.kind === 'FUEL'
                                    ? { kind: 'FUEL', record: row.fuelRecord }
                                    : { kind: 'MAINTENANCE', record: row.maintRecord },
                              })
                            }
                          >
                            {row.kind === 'FUEL' ? t('fr23.actions.viewReceipt') : t('fr23.actions.viewInvoice')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: MAINTENANCE & SERVICE LOGS */}
      {tab === 'MAINTENANCE' && (
        <Card
          flush
          title={t('fr23.tabs.maintenance')}
          actions={
            canEdit && (
              <Button
                size="sm"
                leftIcon={<Icon name="plus" size={14} />}
                onClick={() => setModal({ kind: 'cost', mode: 'MAINTENANCE' })}
              >
                {t('fr23.actions.logMaint')}
              </Button>
            )
          }
        >
          {filteredMaintLogs.length === 0 ? (
            <p className={styles.emptyState}>{t('fr23.filter.emptyLogs')}</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('fr23.expense.col.date')}</th>
                    <th scope="col">{t('fr23.recentFuel.col.vehicle')}</th>
                    <th scope="col">{t('fr23.maint.col.type')}</th>
                    <th scope="col">{t('fr23.maint.col.odometer')}</th>
                    <th scope="col">{t('fr23.maint.col.invoice')}</th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.maint.col.cost')}
                    </th>
                    <th scope="col">{t('fr23.expense.col.status')}</th>
                    <th scope="col" className={styles.actionCol}>
                      {t('fr23.col.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMaintLogs.map((m) => {
                    const veh = vehicleById.get(m.vehicleId);
                    const pct =
                      m.nextServiceDueKm > 0
                        ? Math.min(
                            100,
                            Math.round(((veh?.currentOdometerKm ?? m.odometerKm) / m.nextServiceDueKm) * 100),
                          )
                        : 0;
                    return (
                      <tr key={m.id}>
                        <td>{formatDate(m.date, locale)}</td>
                        <td className={styles.mono}>{veh?.regNo ?? m.vehicleId}</td>
                        <td>
                          <div className={styles.cellStack}>
                            <strong>{t(`fr23.serviceType.${m.serviceType}`)}</strong>
                            <span className={styles.subText}>{m.description}</span>
                          </div>
                        </td>
                        <td>
                          <div className={styles.progressCell}>
                            <span className={styles.monoSub}>
                              {(veh?.currentOdometerKm ?? m.odometerKm).toLocaleString()} /{' '}
                              {m.nextServiceDueKm.toLocaleString()} km
                            </span>
                            <div className={styles.progressTrack} aria-hidden="true">
                              <div
                                className={[styles.progressFill, pct >= 95 && styles.progressWarn]
                                  .filter(Boolean)
                                  .join(' ')}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>{m.workshopInvoiceNo}</td>
                        <td className={styles.num}>{formatLkr(m.costLkr)}</td>
                        <td>
                          <Badge tone="ok">{t('fr23.expense.verified')}</Badge>
                        </td>
                        <td className={styles.actionCol}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setModal({
                                kind: 'details',
                                target: { kind: 'MAINTENANCE', record: m },
                              })
                            }
                          >
                            {t('fr23.actions.viewInvoice')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 4: FUEL COST RECORDS */}
      {tab === 'FUEL' && (
        <Card
          flush
          title={t('fr23.tabs.fuel')}
          actions={
            canEdit && (
              <Button
                size="sm"
                leftIcon={<Icon name="plus" size={14} />}
                onClick={() => setModal({ kind: 'cost', mode: 'FUEL' })}
              >
                {t('fr23.actions.logFuel')}
              </Button>
            )
          }
        >
          {filteredFuelLogs.length === 0 ? (
            <p className={styles.emptyState}>{t('fr23.filter.emptyLogs')}</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('fr23.recentFuel.col.date')}</th>
                    <th scope="col">{t('fr23.expense.col.vehicleDriver')}</th>
                    <th scope="col">{t('fr23.recentFuel.col.tripRef')}</th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.fuel.col.odometer')}
                    </th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.recentFuel.col.liters')}
                    </th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.fuel.col.unitPrice')}
                    </th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.fuel.col.efficiency')}
                    </th>
                    <th scope="col" className={styles.num}>
                      {t('fr23.recentFuel.col.cost')}
                    </th>
                    <th scope="col">{t('fr23.fuel.col.station')}</th>
                    <th scope="col" className={styles.actionCol}>
                      {t('fr23.col.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFuelLogs.map((f) => {
                    const veh = vehicleById.get(f.vehicleId);
                    const drv = f.driverId ? driverById.get(f.driverId) : undefined;
                    return (
                      <tr key={f.id}>
                        <td>{formatDate(f.date, locale)}</td>
                        <td>
                          <div className={styles.cellStack}>
                            <strong className={styles.mono}>{veh?.regNo ?? f.vehicleId}</strong>
                            <span className={styles.subText}>{drv?.fullName ?? '—'}</span>
                          </div>
                        </td>
                        <td className={styles.mono}>{f.tripRef ?? 'YARD'}</td>
                        <td className={styles.num}>{f.odometerKm.toLocaleString()} km</td>
                        <td className={styles.num}>{f.liters} L</td>
                        <td className={styles.num}>{formatLkr(f.unitPriceLkr)}</td>
                        <td className={styles.num}>{f.efficiencyKmPerL > 0 ? `${f.efficiencyKmPerL} km/L` : '—'}</td>
                        <td className={styles.num}>{formatLkr(f.totalCostLkr)}</td>
                        <td>{f.stationNotes}</td>
                        <td className={styles.actionCol}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setModal({ kind: 'details', target: { kind: 'FUEL', record: f } })}
                          >
                            {t('fr23.actions.viewReceipt')}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Interactive Modals */}
      {modal?.kind === 'vehicle' && (
        <VehicleFormDialog
          vehicle={modal.vehicle}
          drivers={drivers}
          onClose={() => setModal(null)}
          onSave={onSaveVehicle}
        />
      )}

      {modal?.kind === 'driver' && (
        <DriverFormDialog
          driver={modal.driver}
          vehicles={vehicles}
          onClose={() => setModal(null)}
          onSave={onSaveDriver}
        />
      )}

      {modal?.kind === 'cost' && (
        <FuelMaintenanceDialog
          initialMode={modal.mode}
          initialVehicleId={modal.vehicleId}
          vehicles={vehicles}
          onClose={() => setModal(null)}
          onLogFuel={onLogFuel}
          onLogMaintenance={onLogMaint}
        />
      )}

      {modal?.kind === 'details' && (
        <DetailsDialog
          target={modal.target}
          driverById={driverById}
          vehicleById={vehicleById}
          monthlyFuelLkr={modal.target.kind === 'VEHICLE' ? (fuelCostByVehicle.get(modal.target.vehicle.id) ?? 0) : 0}
          canEdit={canEdit}
          onClose={() => setModal(null)}
          onEditVehicle={(v) => setModal({ kind: 'vehicle', vehicle: v })}
        />
      )}
    </div>
  );
}
