'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useFr23T } from '../i18n/messages';
import { evaluateCompliance, evaluateVehicleCompliance, formatLkr } from '../schemas/fleet.schema';
import type { FleetDriver, FleetVehicle, FuelLogRecord, MaintenanceLogRecord } from '../types/fleet.types';

import styles from './FleetPage.module.css';
import { COMPLIANCE_TONE, VEHICLE_STATUS_TONE, complianceLabelArgs } from './status';

export type DetailsTarget =
  | { kind: 'VEHICLE'; vehicle: FleetVehicle }
  | { kind: 'FUEL'; record: FuelLogRecord }
  | { kind: 'MAINTENANCE'; record: MaintenanceLogRecord };

interface DetailsDialogProps {
  target: DetailsTarget;
  driverById: Map<string, FleetDriver>;
  vehicleById: Map<string, FleetVehicle>;
  monthlyFuelLkr?: number;
  canEdit: boolean;
  onClose: () => void;
  onEditVehicle?: (vehicle: FleetVehicle) => void;
}

export function DetailsDialog({
  target,
  driverById,
  vehicleById,
  monthlyFuelLkr = 0,
  canEdit,
  onClose,
  onEditVehicle,
}: DetailsDialogProps) {
  const t = useFr23T();
  const locale = useLocale();

  if (target.kind === 'VEHICLE') {
    const v = target.vehicle;
    const driver = v.assignedDriverId ? driverById.get(v.assignedDriverId) : undefined;
    const rev = evaluateCompliance(v.revenueLicenceExpiry);
    const ins = evaluateCompliance(v.insuranceExpiry);
    const overall = evaluateVehicleCompliance(v);
    const revLbl = complianceLabelArgs(rev.state, rev.daysRemaining);
    const insLbl = complianceLabelArgs(ins.state, ins.daysRemaining);

    return (
      <Dialog
        open
        onClose={onClose}
        size="md"
        eyebrow={t('fr23.modal.details.vehicleEyebrow')}
        title={`${v.regNo} - ${t(`fr23.vehicleType.${v.vehicleType}`)}`}
        closeLabel={t('common.close')}
        footerStart={
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
        }
        footer={
          canEdit &&
          onEditVehicle && <Button onClick={() => onEditVehicle(v)}>{t('fr23.modal.details.editVehicle')}</Button>
        }
      >
        <div className={styles.form}>
          <div className={styles.detailsBadges}>
            <Badge tone={VEHICLE_STATUS_TONE[v.status]}>{t(`fr23.vehicleStatus.${v.status}`)}</Badge>
            <Badge tone={COMPLIANCE_TONE[overall.state]}>
              {t(
                complianceLabelArgs(overall.state, overall.daysRemaining).key,
                complianceLabelArgs(overall.state, overall.daysRemaining).params,
              )}
            </Badge>
          </div>

          <dl className={styles.summary}>
            <div>
              <dt>{t('fr23.col.typeCapacity')}</dt>
              <dd>
                {t(`fr23.vehicleType.${v.vehicleType}`)} ({v.capacityLabel})
              </dd>
            </div>
            <div>
              <dt>{t('fr23.modal.vehicle.depot')}</dt>
              <dd>{v.depotLocation}</dd>
            </div>
            <div>
              <dt>{t('fr23.col.assignedDriver')}</dt>
              <dd>
                {driver
                  ? `${driver.fullName} · ${driver.licenceNo} (${driver.contactPhone})`
                  : t('fr23.col.unassigned')}
              </dd>
            </div>
            <div>
              <dt>{t('fr23.modal.vehicle.revExpiry')}</dt>
              <dd>
                {formatDate(v.revenueLicenceExpiry, locale)} · {t(revLbl.key, revLbl.params)}
              </dd>
            </div>
            <div>
              <dt>{t('fr23.modal.vehicle.insExpiry')}</dt>
              <dd>
                {formatDate(v.insuranceExpiry, locale)} · {t(insLbl.key, insLbl.params)}
              </dd>
            </div>
            <div>
              <dt>{t('fr23.col.serviceDue')}</dt>
              <dd className={styles.mono}>
                {v.currentOdometerKm.toLocaleString()} km / Due {v.nextServiceDueKm.toLocaleString()} km
              </dd>
            </div>
            <div>
              <dt>{t('fr23.col.fuelMonth')}</dt>
              <dd className={styles.mono}>{formatLkr(monthlyFuelLkr)}</dd>
            </div>
          </dl>
        </div>
      </Dialog>
    );
  }

  if (target.kind === 'FUEL') {
    const r = target.record;
    const veh = vehicleById.get(r.vehicleId);
    const drv = r.driverId ? driverById.get(r.driverId) : undefined;

    return (
      <Dialog
        open
        onClose={onClose}
        size="sm"
        eyebrow={t('fr23.modal.details.receiptEyebrow')}
        title={t('fr23.modal.details.fuelTitle', { regNo: veh?.regNo ?? r.vehicleId })}
        closeLabel={t('common.close')}
        footer={<Button onClick={onClose}>{t('common.close')}</Button>}
      >
        <dl className={styles.summary}>
          <div>
            <dt>{t('fr23.expense.col.date')}</dt>
            <dd>{formatDate(r.date, locale)}</dd>
          </div>
          <div>
            <dt>{t('fr23.col.assignedDriver')}</dt>
            <dd>{drv ? drv.fullName : '-'}</dd>
          </div>
          <div>
            <dt>{t('fr23.recentFuel.col.tripRef')}</dt>
            <dd className={styles.mono}>{r.tripRef ?? 'YARD-REFUEL'}</dd>
          </div>
          <div>
            <dt>{t('fr23.recentFuel.col.liters')}</dt>
            <dd className={styles.mono}>{r.liters} L</dd>
          </div>
          <div>
            <dt>{t('fr23.fuel.col.unitPrice')}</dt>
            <dd className={styles.mono}>{formatLkr(r.unitPriceLkr)} / L</dd>
          </div>
          <div>
            <dt>{t('fr23.fuel.col.efficiency')}</dt>
            <dd className={styles.mono}>{r.efficiencyKmPerL > 0 ? `${r.efficiencyKmPerL} km/L` : '-'}</dd>
          </div>
          <div>
            <dt>{t('fr23.recentFuel.col.cost')}</dt>
            <dd className={styles.mono}>{formatLkr(r.totalCostLkr)}</dd>
          </div>
          <div>
            <dt>{t('fr23.fuel.col.station')}</dt>
            <dd>{r.stationNotes}</dd>
          </div>
        </dl>
      </Dialog>
    );
  }

  const m = target.record;
  const veh = vehicleById.get(m.vehicleId);
  const drv = m.driverId ? driverById.get(m.driverId) : undefined;

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      eyebrow={t('fr23.modal.details.receiptEyebrow')}
      title={t('fr23.modal.details.maintTitle', { regNo: veh?.regNo ?? m.vehicleId })}
      closeLabel={t('common.close')}
      footer={<Button onClick={onClose}>{t('common.close')}</Button>}
    >
      <dl className={styles.summary}>
        <div>
          <dt>{t('fr23.expense.col.date')}</dt>
          <dd>{formatDate(m.date, locale)}</dd>
        </div>
        <div>
          <dt>{t('fr23.maint.col.type')}</dt>
          <dd>{t(`fr23.serviceType.${m.serviceType}`)}</dd>
        </div>
        <div>
          <dt>{t('fr23.col.assignedDriver')}</dt>
          <dd>{drv ? drv.fullName : '-'}</dd>
        </div>
        <div>
          <dt>{t('fr23.maint.col.odometer')}</dt>
          <dd className={styles.mono}>
            {m.odometerKm.toLocaleString()} km → Due {m.nextServiceDueKm.toLocaleString()} km
          </dd>
        </div>
        <div>
          <dt>{t('fr23.maint.col.invoice')}</dt>
          <dd>{m.workshopInvoiceNo}</dd>
        </div>
        <div>
          <dt>{t('fr23.maint.col.cost')}</dt>
          <dd className={styles.mono}>{formatLkr(m.costLkr)}</dd>
        </div>
        <div>
          <dt>{t('fr23.expense.col.details')}</dt>
          <dd>{m.description}</dd>
        </div>
      </dl>
    </Dialog>
  );
}
