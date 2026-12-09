'use client';

import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr23T } from '../i18n/messages';
import { evaluateCompliance, validateSaveVehicle } from '../schemas/fleet.schema';
import type { FleetDriver, FleetVehicle, SaveVehicleInput, VehicleStatus, VehicleType } from '../types/fleet.types';

import styles from './FleetPage.module.css';

interface VehicleFormDialogProps {
  vehicle?: FleetVehicle | null;
  drivers: FleetDriver[];
  onClose: () => void;
  onSave: (input: SaveVehicleInput) => Promise<void>;
}

const DEFAULT_REVENUE_EXPIRY = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(d);
};

export function VehicleFormDialog({ vehicle, drivers, onClose, onSave }: VehicleFormDialogProps) {
  const t = useFr23T();
  const formId = useId();

  const [regNo, setRegNo] = useState(vehicle?.regNo ?? '');
  const [vehicleType, setVehicleType] = useState<VehicleType>(vehicle?.vehicleType ?? 'HEAVY_TIMBER_LORRY');
  const [capacityLabel, setCapacityLabel] = useState(vehicle?.capacityLabel ?? '15 Tons');
  const [assignedDriverId, setAssignedDriverId] = useState(vehicle?.assignedDriverId ?? '');
  const [revenueLicenceExpiry, setRevenueLicenceExpiry] = useState(
    vehicle?.revenueLicenceExpiry ?? DEFAULT_REVENUE_EXPIRY(),
  );
  const [insuranceExpiry, setInsuranceExpiry] = useState(vehicle?.insuranceExpiry ?? DEFAULT_REVENUE_EXPIRY());
  const [currentOdometerKm, setCurrentOdometerKm] = useState(vehicle ? String(vehicle.currentOdometerKm) : '0');
  const [nextServiceDueKm, setNextServiceDueKm] = useState(vehicle ? String(vehicle.nextServiceDueKm) : '45000');
  const [status, setStatus] = useState<VehicleStatus>(vehicle?.status ?? 'ACTIVE');
  const [depotLocation, setDepotLocation] = useState(vehicle?.depotLocation ?? 'Central Sawmill Depot');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const revCheck = evaluateCompliance(revenueLicenceExpiry);
  const insCheck = evaluateCompliance(insuranceExpiry);
  const hasComplianceWarning = revCheck.state !== 'VALID' || insCheck.state !== 'VALID';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: SaveVehicleInput = {
      id: vehicle?.id,
      regNo,
      vehicleType,
      capacityLabel,
      assignedDriverId: assignedDriverId || undefined,
      revenueLicenceExpiry,
      insuranceExpiry,
      currentOdometerKm,
      nextServiceDueKm,
      status,
      depotLocation,
    };
    const nextErrors = validateSaveVehicle(payload);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setBusy(true);
    setFailed(false);
    try {
      await onSave(payload);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      eyebrow={t('fr23.modal.vehicle.eyebrow')}
      title={
        vehicle ? t('fr23.modal.vehicle.editTitle', { regNo: vehicle.regNo }) : t('fr23.modal.vehicle.createTitle')
      }
      description={t('fr23.modal.vehicle.desc')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy}>
          {t('fr23.modal.vehicle.submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.vehicle.regNo')}
            placeholder={t('fr23.modal.vehicle.regNoPlaceholder')}
            value={regNo}
            onChange={(e) => {
              setRegNo(e.target.value);
              if (errors.regNo) setErrors({ ...errors, regNo: '' });
            }}
            error={errors.regNo ? t(errors.regNo) : undefined}
            required
            autoFocus
          />
          <SelectField
            label={t('fr23.modal.vehicle.type')}
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            options={[
              { value: 'HEAVY_TIMBER_LORRY', label: t('fr23.vehicleType.HEAVY_TIMBER_LORRY') },
              { value: 'FLATBED_TRUCK', label: t('fr23.vehicleType.FLATBED_TRUCK') },
              { value: 'TRACTOR_TRAILER', label: t('fr23.vehicleType.TRACTOR_TRAILER') },
              { value: 'CRANE_LOADER_TRUCK', label: t('fr23.vehicleType.CRANE_LOADER_TRUCK') },
            ]}
            required
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.vehicle.capacity')}
            placeholder={t('fr23.modal.vehicle.capacityPlaceholder')}
            value={capacityLabel}
            onChange={(e) => setCapacityLabel(e.target.value)}
          />
          <SelectField
            label={t('fr23.modal.vehicle.driver')}
            placeholder={t('fr23.col.unassigned')}
            value={assignedDriverId}
            onChange={(e) => setAssignedDriverId(e.target.value)}
            options={drivers.map((d) => ({
              value: d.id,
              label: `${d.fullName} (${d.licenceNo})`,
            }))}
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.vehicle.revExpiry')}
            type="date"
            value={revenueLicenceExpiry}
            onChange={(e) => {
              setRevenueLicenceExpiry(e.target.value);
              if (errors.revenueLicenceExpiry) setErrors({ ...errors, revenueLicenceExpiry: '' });
            }}
            error={errors.revenueLicenceExpiry ? t(errors.revenueLicenceExpiry) : undefined}
            required
          />
          <TextField
            label={t('fr23.modal.vehicle.insExpiry')}
            type="date"
            value={insuranceExpiry}
            onChange={(e) => {
              setInsuranceExpiry(e.target.value);
              if (errors.insuranceExpiry) setErrors({ ...errors, insuranceExpiry: '' });
            }}
            error={errors.insuranceExpiry ? t(errors.insuranceExpiry) : undefined}
            required
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.vehicle.odometer')}
            type="number"
            inputMode="numeric"
            value={currentOdometerKm}
            onChange={(e) => {
              setCurrentOdometerKm(e.target.value);
              if (errors.currentOdometerKm) setErrors({ ...errors, currentOdometerKm: '' });
            }}
            error={errors.currentOdometerKm ? t(errors.currentOdometerKm) : undefined}
          />
          <TextField
            label={t('fr23.modal.vehicle.nextService')}
            type="number"
            inputMode="numeric"
            value={nextServiceDueKm}
            onChange={(e) => {
              setNextServiceDueKm(e.target.value);
              if (errors.nextServiceDueKm) setErrors({ ...errors, nextServiceDueKm: '' });
            }}
            error={errors.nextServiceDueKm ? t(errors.nextServiceDueKm) : undefined}
          />
        </div>

        <div className={styles.formRow}>
          <SelectField
            label={t('fr23.modal.vehicle.status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as VehicleStatus)}
            options={[
              { value: 'ACTIVE', label: t('fr23.vehicleStatus.ACTIVE') },
              { value: 'IN_WORKSHOP', label: t('fr23.vehicleStatus.IN_WORKSHOP') },
              { value: 'STANDBY', label: t('fr23.vehicleStatus.STANDBY') },
            ]}
          />
          <TextField
            label={t('fr23.modal.vehicle.depot')}
            value={depotLocation}
            onChange={(e) => setDepotLocation(e.target.value)}
          />
        </div>

        {hasComplianceWarning ? (
          <Callout tone="warn">{t('fr23.modal.vehicle.expiryWarn')}</Callout>
        ) : (
          <Callout tone="info">{t('fr23.modal.vehicle.alertNote')}</Callout>
        )}
      </form>
    </Dialog>
  );
}
