'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  fetchFleetData,
  logFuelEntry,
  logMaintenanceEntry,
  renewComplianceLicence,
  saveDriver,
  saveVehicle,
  type FleetStoreState,
} from '../api/fleet.api';
import { evaluateDriverCompliance, evaluateVehicleCompliance, isVehicleServiceDue } from '../schemas/fleet.schema';
import type {
  ExpiryAlertItem,
  FleetDriver,
  FleetKpis,
  FleetVehicle,
  LogFuelInput,
  LogMaintenanceInput,
  SaveDriverInput,
  SaveVehicleInput,
} from '../types/fleet.types';

const EMPTY_STATE: FleetStoreState = {
  vehicles: [],
  drivers: [],
  fuelLogs: [],
  maintenanceLogs: [],
};

export function useFleetManagement() {
  const [data, setData] = useState<FleetStoreState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchFleetData()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => {
    setLoading(true);
    setVersion((v) => v + 1);
  }, []);

  const handleSaveVehicle = useCallback(async (input: SaveVehicleInput) => {
    const next = await saveVehicle(input);
    setData(next);
    return next;
  }, []);

  const handleSaveDriver = useCallback(async (input: SaveDriverInput) => {
    const next = await saveDriver(input);
    setData(next);
    return next;
  }, []);

  const handleLogFuel = useCallback(async (input: LogFuelInput) => {
    const next = await logFuelEntry(input);
    setData(next);
    return next;
  }, []);

  const handleLogMaintenance = useCallback(async (input: LogMaintenanceInput) => {
    const next = await logMaintenanceEntry(input);
    setData(next);
    return next;
  }, []);

  const handleRenewCompliance = useCallback(async (kind: 'VEHICLE' | 'DRIVER', targetId: string) => {
    const next = await renewComplianceLicence(kind, targetId);
    setData(next);
    return next;
  }, []);

  const driverById = useMemo(() => {
    const map = new Map<string, FleetDriver>();
    for (const d of data.drivers) map.set(d.id, d);
    return map;
  }, [data.drivers]);

  const vehicleById = useMemo(() => {
    const map = new Map<string, FleetVehicle>();
    for (const v of data.vehicles) map.set(v.id, v);
    return map;
  }, [data.vehicles]);

  const fuelCostByVehicle = useMemo(() => {
    const totals = new Map<string, number>();
    for (const f of data.fuelLogs) {
      totals.set(f.vehicleId, (totals.get(f.vehicleId) ?? 0) + f.totalCostLkr);
    }
    return totals;
  }, [data.fuelLogs]);

  const expiryAlerts = useMemo<ExpiryAlertItem[]>(() => {
    const alerts: ExpiryAlertItem[] = [];

    for (const v of data.vehicles) {
      const comp = evaluateVehicleCompliance(v);
      if (comp.state !== 'VALID') {
        alerts.push({
          id: `alert-v-${v.id}`,
          kind: 'VEHICLE',
          targetId: v.id,
          title: v.regNo,
          subtitle: v.depotLocation,
          daysRemaining: comp.daysRemaining,
          state: comp.state,
          expiryDate: comp.earliestDate,
        });
      }
    }

    for (const d of data.drivers) {
      const comp = evaluateDriverCompliance(d);
      if (comp.state !== 'VALID') {
        alerts.push({
          id: `alert-d-${d.id}`,
          kind: 'DRIVER',
          targetId: d.id,
          title: `${d.fullName} (${d.licenceNo})`,
          subtitle: d.driverCode,
          daysRemaining: comp.daysRemaining,
          state: comp.state,
          expiryDate: d.licenceExpiry,
        });
      }
    }

    return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [data.vehicles, data.drivers]);

  const kpis = useMemo<FleetKpis>(() => {
    const totalVehicles = data.vehicles.length;
    const activeVehicles = data.vehicles.filter((v) => v.status !== 'IN_WORKSHOP').length;
    const workshopVehicles = data.vehicles.filter((v) => v.status === 'IN_WORKSHOP').length;
    const totalDrivers = data.drivers.length;
    const onDutyDrivers = data.drivers.filter((d) => d.dutyStatus === 'ON_DUTY').length;
    const dueForServiceCount = data.vehicles.filter((v) => v.status === 'IN_WORKSHOP' || isVehicleServiceDue(v)).length;
    const monthlyFuelLkr = data.fuelLogs.reduce((sum, r) => sum + r.totalCostLkr, 0);
    const monthlyMaintenanceLkr = data.maintenanceLogs.reduce((sum, r) => sum + r.costLkr, 0);

    return {
      totalVehicles,
      activeVehicles,
      workshopVehicles,
      totalDrivers,
      onDutyDrivers,
      expiringLicencesCount: expiryAlerts.length,
      dueForServiceCount,
      monthlyFuelLkr,
      monthlyMaintenanceLkr,
      monthlyTotalLkr: monthlyFuelLkr + monthlyMaintenanceLkr,
    };
  }, [data.vehicles, data.drivers, data.fuelLogs, data.maintenanceLogs, expiryAlerts.length]);

  return {
    ...data,
    loading,
    error,
    reload,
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
  };
}
