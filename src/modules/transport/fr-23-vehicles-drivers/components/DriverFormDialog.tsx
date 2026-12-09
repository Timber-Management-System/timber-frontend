'use client';

import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr23T } from '../i18n/messages';
import { evaluateCompliance, validateSaveDriver } from '../schemas/fleet.schema';
import type { DriverDutyStatus, FleetDriver, FleetVehicle, LicenceClass, SaveDriverInput } from '../types/fleet.types';

import styles from './FleetPage.module.css';

interface DriverFormDialogProps {
  driver?: FleetDriver | null;
  vehicles: FleetVehicle[];
  onClose: () => void;
  onSave: (input: SaveDriverInput) => Promise<void>;
}

const DEFAULT_LICENCE_EXPIRY = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 2);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(d);
};

export function DriverFormDialog({ driver, vehicles, onClose, onSave }: DriverFormDialogProps) {
  const t = useFr23T();
  const formId = useId();

  const [fullName, setFullName] = useState(driver?.fullName ?? '');
  const [nicOrEmployeeId, setNicOrEmployeeId] = useState(driver?.nicOrEmployeeId ?? '');
  const [licenceNo, setLicenceNo] = useState(driver?.licenceNo ?? '');
  const [licenceClass, setLicenceClass] = useState<LicenceClass>(driver?.licenceClass ?? 'HEAVY_CE');
  const [licenceExpiry, setLicenceExpiry] = useState(driver?.licenceExpiry ?? DEFAULT_LICENCE_EXPIRY());
  const [assignedVehicleId, setAssignedVehicleId] = useState(driver?.assignedVehicleId ?? '');
  const [contactPhone, setContactPhone] = useState(driver?.contactPhone ?? '');
  const [dutyStatus, setDutyStatus] = useState<DriverDutyStatus>(driver?.dutyStatus ?? 'ON_DUTY');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const licenceCheck = evaluateCompliance(licenceExpiry);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: SaveDriverInput = {
      id: driver?.id,
      fullName,
      nicOrEmployeeId,
      licenceNo,
      licenceClass,
      licenceExpiry,
      assignedVehicleId: assignedVehicleId || undefined,
      contactPhone,
      dutyStatus,
    };
    const nextErrors = validateSaveDriver(payload);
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
      eyebrow={t('fr23.modal.driver.eyebrow')}
      title={
        driver ? t('fr23.modal.driver.editTitle', { code: driver.driverCode }) : t('fr23.modal.driver.createTitle')
      }
      description={t('fr23.modal.driver.desc')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy}>
          {t('fr23.modal.driver.submit')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.driver.fullName')}
            placeholder={t('fr23.modal.driver.fullNamePlaceholder')}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName) setErrors({ ...errors, fullName: '' });
            }}
            error={errors.fullName ? t(errors.fullName) : undefined}
            required
            autoFocus
          />
          <TextField
            label={t('fr23.modal.driver.nic')}
            placeholder={t('fr23.modal.driver.nicPlaceholder')}
            value={nicOrEmployeeId}
            onChange={(e) => setNicOrEmployeeId(e.target.value)}
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.driver.licenceNo')}
            placeholder={t('fr23.modal.driver.licenceNoPlaceholder')}
            value={licenceNo}
            onChange={(e) => {
              setLicenceNo(e.target.value);
              if (errors.licenceNo) setErrors({ ...errors, licenceNo: '' });
            }}
            error={errors.licenceNo ? t(errors.licenceNo) : undefined}
            required
          />
          <SelectField
            label={t('fr23.modal.driver.licenceClass')}
            value={licenceClass}
            onChange={(e) => setLicenceClass(e.target.value as LicenceClass)}
            options={[
              { value: 'HEAVY_CE', label: t('fr23.licenceClass.HEAVY_CE') },
              { value: 'HEAVY_C', label: t('fr23.licenceClass.HEAVY_C') },
              { value: 'LIGHT_B', label: t('fr23.licenceClass.LIGHT_B') },
            ]}
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.driver.licenceExpiry')}
            type="date"
            value={licenceExpiry}
            onChange={(e) => {
              setLicenceExpiry(e.target.value);
              if (errors.licenceExpiry) setErrors({ ...errors, licenceExpiry: '' });
            }}
            error={errors.licenceExpiry ? t(errors.licenceExpiry) : undefined}
            required
          />
          <SelectField
            label={t('fr23.modal.driver.vehicle')}
            placeholder={t('fr23.col.unassigned')}
            value={assignedVehicleId}
            onChange={(e) => setAssignedVehicleId(e.target.value)}
            options={vehicles.map((v) => ({
              value: v.id,
              label: `${v.regNo} (${t(`fr23.vehicleType.${v.vehicleType}`)})`,
            }))}
          />
        </div>

        <div className={styles.formRow}>
          <TextField
            label={t('fr23.modal.driver.phone')}
            placeholder={t('fr23.modal.driver.phonePlaceholder')}
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
          />
          <SelectField
            label={t('fr23.modal.driver.dutyStatus')}
            value={dutyStatus}
            onChange={(e) => setDutyStatus(e.target.value as DriverDutyStatus)}
            options={[
              { value: 'ON_DUTY', label: t('fr23.dutyStatus.ON_DUTY') },
              { value: 'STANDBY', label: t('fr23.dutyStatus.STANDBY') },
              { value: 'ON_LEAVE', label: t('fr23.dutyStatus.ON_LEAVE') },
            ]}
          />
        </div>

        {licenceCheck.state !== 'VALID' && <Callout tone="warn">{t('fr23.modal.driver.expiryWarn')}</Callout>}
      </form>
    </Dialog>
  );
}
