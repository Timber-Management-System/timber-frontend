'use client';

import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';

import { fetchTripsData, type Trip } from '@/modules/transport/fr-20-trips';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr23T } from '../i18n/messages';
import { computeFuelMetrics, formatLkr, validateLogFuel, validateLogMaintenance } from '../schemas/fleet.schema';
import type { FleetVehicle, LogFuelInput, LogMaintenanceInput, ServiceType } from '../types/fleet.types';

import styles from './FleetPage.module.css';

interface FuelMaintenanceDialogProps {
  initialMode?: 'FUEL' | 'MAINTENANCE';
  initialVehicleId?: string;
  vehicles: FleetVehicle[];
  onClose: () => void;
  onLogFuel: (input: LogFuelInput) => Promise<void>;
  onLogMaintenance: (input: LogMaintenanceInput) => Promise<void>;
}

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

export function FuelMaintenanceDialog({
  initialMode = 'FUEL',
  initialVehicleId,
  vehicles,
  onClose,
  onLogFuel,
  onLogMaintenance,
}: FuelMaintenanceDialogProps) {
  const t = useFr23T();
  const formId = useId();
  const [mode, setMode] = useState<'FUEL' | 'MAINTENANCE'>(initialMode);

  const defaultVeh = vehicles.find((v) => v.id === initialVehicleId) ?? vehicles[0];
  const [vehicleId, setVehicleId] = useState(defaultVeh?.id ?? '');
  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);
  const prevOdo = selectedVehicle?.currentOdometerKm ?? 0;

  // Fuel fields
  // Empty = not linked to a trip (depot refuelling).
  const [tripRef, setTripRef] = useState('');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [fuelDate, setFuelDate] = useState(todayIso());
  // Amounts start empty so that nothing is recorded that the user did not type.
  const [fuelOdometer, setFuelOdometer] = useState('');
  const [liters, setLiters] = useState('');
  const [totalCostLkr, setTotalCostLkr] = useState('');
  const [stationNotes, setStationNotes] = useState('');

  // Maintenance fields
  const [serviceType, setServiceType] = useState<ServiceType>('SCHEDULED_SERVICE');
  const [maintDate, setMaintDate] = useState(todayIso());
  const [maintOdo, setMaintOdo] = useState(defaultVeh ? String(defaultVeh.currentOdometerKm) : '');
  const [nextDueKm, setNextDueKm] = useState(defaultVeh ? String(defaultVeh.currentOdometerKm + 10000) : '55000');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [maintCost, setMaintCost] = useState('');
  const [maintDesc, setMaintDesc] = useState('');
  const [markActive, setMarkActive] = useState(defaultVeh?.status === 'IN_WORKSHOP');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const liveCalc = useMemo(
    () => computeFuelMetrics(liters, totalCostLkr, fuelOdometer, prevOdo),
    [liters, totalCostLkr, fuelOdometer, prevOdo],
  );

  useEffect(() => {
    let cancelled = false;
    fetchTripsData()
      .then((data) => {
        if (!cancelled) setTrips(data.trips);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  function handleVehicleChange(nextId: string) {
    setVehicleId(nextId);
    const veh = vehicles.find((v) => v.id === nextId);
    if (veh) {
      setFuelOdometer('');
      setMaintOdo(String(veh.currentOdometerKm));
      setNextDueKm(String(veh.currentOdometerKm + 10000));
      setMarkActive(veh.status === 'IN_WORKSHOP');
    }
    setTripRef('');
    setErrors({});
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFailed(false);

    if (mode === 'FUEL') {
      const payload: LogFuelInput = {
        vehicleId,
        tripRef,
        date: fuelDate,
        odometerKm: fuelOdometer,
        liters,
        totalCostLkr,
        stationNotes,
      };
      const nextErrors = validateLogFuel(payload, prevOdo);
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      setBusy(true);
      try {
        await onLogFuel(payload);
        onClose();
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    } else {
      const payload: LogMaintenanceInput = {
        vehicleId,
        serviceType,
        date: maintDate,
        odometerKm: maintOdo,
        nextServiceDueKm: nextDueKm,
        workshopInvoiceNo: invoiceNo,
        description: maintDesc,
        costLkr: maintCost,
        markVehicleActive: markActive,
      };
      const nextErrors = validateLogMaintenance(payload);
      if (Object.keys(nextErrors).length > 0) {
        setErrors(nextErrors);
        return;
      }
      setBusy(true);
      try {
        await onLogMaintenance(payload);
        onClose();
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      eyebrow={t('fr23.modal.cost.eyebrow')}
      title={t('fr23.modal.cost.title')}
      description={t('fr23.modal.cost.desc')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy}>
          {t('fr23.modal.cost.submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}

        <div className={styles.modeSwitch} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'FUEL'}
            className={[styles.modeBtn, mode === 'FUEL' && styles.modeBtnActive].filter(Boolean).join(' ')}
            onClick={() => {
              setMode('FUEL');
              setErrors({});
            }}
          >
            {t('fr23.modal.cost.tabFuel')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'MAINTENANCE'}
            className={[styles.modeBtn, mode === 'MAINTENANCE' && styles.modeBtnActive].filter(Boolean).join(' ')}
            onClick={() => {
              setMode('MAINTENANCE');
              setErrors({});
            }}
          >
            {t('fr23.modal.cost.tabMaint')}
          </button>
        </div>

        <SelectField
          label={t('fr23.modal.cost.selectVehicle')}
          value={vehicleId}
          onChange={(e) => handleVehicleChange(e.target.value)}
          options={vehicles.map((v) => ({
            value: v.id,
            label: `${v.regNo} (${v.capacityLabel} · ${v.currentOdometerKm.toLocaleString()} km)`,
          }))}
          error={errors.vehicleId ? t(errors.vehicleId) : undefined}
          required
        />

        {mode === 'FUEL' ? (
          <>
            <SelectField
              label={t('fr23.modal.cost.tripRef')}
              value={tripRef}
              onChange={(e) => setTripRef(e.target.value)}
              options={[
                { value: '', label: t('fr23.modal.cost.noTrip') },
                ...trips
                  .filter((x) => x.vehicleId === vehicleId)
                  .map((x) => ({ value: x.tripCode, label: `${x.tripCode} · ${x.originSite} → ${x.destinationMill}` })),
              ]}
            />

            <div className={styles.formRow}>
              <TextField
                label={t('fr23.modal.cost.date')}
                type="date"
                value={fuelDate}
                onChange={(e) => setFuelDate(e.target.value)}
                error={errors.date ? t(errors.date) : undefined}
                required
              />
              <TextField
                label={t('fr23.modal.cost.odometer')}
                type="number"
                inputMode="numeric"
                value={fuelOdometer}
                onChange={(e) => {
                  setFuelOdometer(e.target.value);
                  if (errors.odometerKm) setErrors({ ...errors, odometerKm: '' });
                }}
                error={errors.odometerKm ? t(errors.odometerKm) : undefined}
              />
            </div>

            <div className={styles.formRow}>
              <TextField
                label={t('fr23.modal.cost.liters')}
                type="number"
                step="0.1"
                inputMode="decimal"
                value={liters}
                onChange={(e) => {
                  setLiters(e.target.value);
                  if (errors.liters) setErrors({ ...errors, liters: '' });
                }}
                error={errors.liters ? t(errors.liters) : undefined}
                required
              />
              <TextField
                label={t('fr23.modal.cost.fuelCost')}
                type="number"
                inputMode="numeric"
                value={totalCostLkr}
                onChange={(e) => {
                  setTotalCostLkr(e.target.value);
                  if (errors.totalCostLkr) setErrors({ ...errors, totalCostLkr: '' });
                }}
                error={errors.totalCostLkr ? t(errors.totalCostLkr) : undefined}
                required
              />
            </div>

            <TextField
              label={t('fr23.modal.cost.stationNotes')}
              placeholder={t('fr23.modal.cost.stationPlaceholder')}
              value={stationNotes}
              onChange={(e) => setStationNotes(e.target.value)}
            />

            <div className={styles.calcBanner}>
              <div>
                <span>{t('fr23.modal.cost.unitPrice')}</span>{' '}
                <strong className={styles.mono}>
                  {liveCalc.unitPriceLkr > 0 ? `${formatLkr(liveCalc.unitPriceLkr)} / L` : '-'}
                </strong>
              </div>
              <div>
                <span>{t('fr23.modal.cost.efficiency')}</span>{' '}
                <strong className={styles.mono}>
                  {liveCalc.efficiencyKmPerL > 0 ? `${liveCalc.efficiencyKmPerL} km / L` : '-'}
                </strong>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.formRow}>
              <SelectField
                label={t('fr23.modal.cost.serviceType')}
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as ServiceType)}
                options={[
                  { value: 'SCHEDULED_SERVICE', label: t('fr23.serviceType.SCHEDULED_SERVICE') },
                  { value: 'BRAKE_SUSPENSION', label: t('fr23.serviceType.BRAKE_SUSPENSION') },
                  { value: 'TYRE_REPLACEMENT', label: t('fr23.serviceType.TYRE_REPLACEMENT') },
                  { value: 'TRANSMISSION_OIL', label: t('fr23.serviceType.TRANSMISSION_OIL') },
                  { value: 'CRANE_HYDRAULIC', label: t('fr23.serviceType.CRANE_HYDRAULIC') },
                  { value: 'EMERGENCY_REPAIR', label: t('fr23.serviceType.EMERGENCY_REPAIR') },
                ]}
              />
              <TextField
                label={t('fr23.modal.cost.date')}
                type="date"
                value={maintDate}
                onChange={(e) => setMaintDate(e.target.value)}
                error={errors.date ? t(errors.date) : undefined}
                required
              />
            </div>

            <div className={styles.formRow}>
              <TextField
                label={t('fr23.modal.cost.serviceOdo')}
                type="number"
                inputMode="numeric"
                value={maintOdo}
                onChange={(e) => setMaintOdo(e.target.value)}
                error={errors.odometerKm ? t(errors.odometerKm) : undefined}
              />
              <TextField
                label={t('fr23.modal.cost.nextDue')}
                type="number"
                inputMode="numeric"
                value={nextDueKm}
                onChange={(e) => setNextDueKm(e.target.value)}
                error={errors.nextServiceDueKm ? t(errors.nextServiceDueKm) : undefined}
              />
            </div>

            <div className={styles.formRow}>
              <TextField
                label={t('fr23.modal.cost.invoiceNo')}
                placeholder={t('fr23.modal.cost.invoicePlaceholder')}
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
              />
              <TextField
                label={t('fr23.modal.cost.serviceCost')}
                type="number"
                inputMode="numeric"
                value={maintCost}
                onChange={(e) => {
                  setMaintCost(e.target.value);
                  if (errors.costLkr) setErrors({ ...errors, costLkr: '' });
                }}
                error={errors.costLkr ? t(errors.costLkr) : undefined}
                required
              />
            </div>

            <TextField
              label={t('fr23.modal.cost.serviceDesc')}
              placeholder={t('fr23.modal.cost.serviceDescPlaceholder')}
              value={maintDesc}
              onChange={(e) => setMaintDesc(e.target.value)}
            />

            <Checkbox
              label={t('fr23.modal.cost.markActive')}
              checked={markActive}
              onChange={(e) => setMarkActive(e.target.checked)}
            />
          </>
        )}
      </form>
    </Dialog>
  );
}
