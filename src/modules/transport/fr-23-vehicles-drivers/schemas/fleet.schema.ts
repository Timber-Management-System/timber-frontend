import type {
  ComplianceState,
  FleetDriver,
  FleetVehicle,
  LogFuelInput,
  LogMaintenanceInput,
  SaveDriverInput,
  SaveVehicleInput,
} from '../types/fleet.types';

export const EXPIRY_WARNING_DAYS = 30;

/**
 * Returns whole calendar days from today (Asia/Colombo) until `isoDate` (YYYY-MM-DD).
 * Negative means already expired.
 */
export function daysUntilDate(isoDate: string): number {
  if (!isoDate) return 0;
  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  const targetMs = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(targetMs)) return 0;
  return Math.round((targetMs - todayMs) / 86_400_000);
}

export function evaluateCompliance(isoDate: string): {
  state: ComplianceState;
  daysRemaining: number;
} {
  const daysRemaining = daysUntilDate(isoDate);
  if (daysRemaining < 0) {
    return { state: 'EXPIRED', daysRemaining };
  }
  if (daysRemaining <= EXPIRY_WARNING_DAYS) {
    return { state: 'EXPIRING_SOON', daysRemaining };
  }
  return { state: 'VALID', daysRemaining };
}

/**
 * Vehicle compliance uses the earlier of Revenue Licence Expiry and Insurance Expiry.
 */
export function evaluateVehicleCompliance(vehicle: FleetVehicle): {
  earliestDate: string;
  state: ComplianceState;
  daysRemaining: number;
  trigger: 'REVENUE' | 'INSURANCE';
} {
  const revDays = daysUntilDate(vehicle.revenueLicenceExpiry);
  const insDays = daysUntilDate(vehicle.insuranceExpiry);
  const trigger = revDays <= insDays ? 'REVENUE' : 'INSURANCE';
  const earliestDate = trigger === 'REVENUE' ? vehicle.revenueLicenceExpiry : vehicle.insuranceExpiry;
  const { state, daysRemaining } = evaluateCompliance(earliestDate);
  return { earliestDate, state, daysRemaining, trigger };
}

export function evaluateDriverCompliance(driver: FleetDriver): {
  state: ComplianceState;
  daysRemaining: number;
} {
  return evaluateCompliance(driver.licenceExpiry);
}

export function isVehicleServiceDue(vehicle: FleetVehicle): boolean {
  return vehicle.currentOdometerKm >= vehicle.nextServiceDueKm - 1000;
}

export function isVehicleServiceOverdue(vehicle: FleetVehicle): boolean {
  return vehicle.currentOdometerKm >= vehicle.nextServiceDueKm;
}

export function computeFuelMetrics(
  litersRaw: string | number,
  totalCostRaw: string | number,
  odometerRaw: string | number,
  previousOdometerKm: number,
): { unitPriceLkr: number; efficiencyKmPerL: number } {
  const liters = Number(litersRaw);
  const totalCost = Number(totalCostRaw);
  const odometer = Number(odometerRaw);

  const unitPriceLkr =
    Number.isFinite(liters) && liters > 0 && Number.isFinite(totalCost) && totalCost > 0
      ? Math.round((totalCost / liters) * 100) / 100
      : 0;

  const distance = Number.isFinite(odometer) && odometer > previousOdometerKm ? odometer - previousOdometerKm : 0;
  const efficiencyKmPerL =
    distance > 0 && Number.isFinite(liters) && liters > 0 ? Math.round((distance / liters) * 10) / 10 : 0;

  return { unitPriceLkr, efficiencyKmPerL };
}

export function formatLkr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-LK')}`;
}

export function validateSaveVehicle(input: SaveVehicleInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.regNo.trim()) {
    errors.regNo = 'validation.required';
  }
  if (!input.vehicleType) {
    errors.vehicleType = 'validation.required';
  }
  if (!input.revenueLicenceExpiry.trim()) {
    errors.revenueLicenceExpiry = 'validation.required';
  }
  if (!input.insuranceExpiry.trim()) {
    errors.insuranceExpiry = 'validation.required';
  }
  if (input.nextServiceDueKm.trim()) {
    const due = Number(input.nextServiceDueKm);
    if (!Number.isFinite(due) || due <= 0) {
      errors.nextServiceDueKm = 'validation.positiveNumber';
    }
  }
  if (input.currentOdometerKm && input.currentOdometerKm.trim()) {
    const odo = Number(input.currentOdometerKm);
    if (!Number.isFinite(odo) || odo < 0) {
      errors.currentOdometerKm = 'fr23.validation.nonNegative';
    }
  }
  return errors;
}

export function validateSaveDriver(input: SaveDriverInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.fullName.trim()) {
    errors.fullName = 'validation.required';
  }
  if (!input.licenceNo.trim()) {
    errors.licenceNo = 'validation.required';
  }
  if (!input.licenceExpiry.trim()) {
    errors.licenceExpiry = 'validation.required';
  }
  return errors;
}

export function validateLogFuel(input: LogFuelInput, previousOdometerKm: number): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.vehicleId) {
    errors.vehicleId = 'validation.required';
  }
  if (!input.date.trim()) {
    errors.date = 'validation.required';
  }
  const liters = Number(input.liters);
  if (!input.liters.trim() || !Number.isFinite(liters) || liters <= 0) {
    errors.liters = 'validation.positiveNumber';
  }
  const cost = Number(input.totalCostLkr);
  if (!input.totalCostLkr.trim() || !Number.isFinite(cost) || cost <= 0) {
    errors.totalCostLkr = 'validation.positiveNumber';
  }
  if (input.odometerKm.trim()) {
    const odo = Number(input.odometerKm);
    if (!Number.isFinite(odo) || odo < 0) {
      errors.odometerKm = 'fr23.validation.nonNegative';
    } else if (odo < previousOdometerKm) {
      errors.odometerKm = 'fr23.validation.odometerBehind';
    }
  }
  return errors;
}

export function validateLogMaintenance(input: LogMaintenanceInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.vehicleId) {
    errors.vehicleId = 'validation.required';
  }
  if (!input.date.trim()) {
    errors.date = 'validation.required';
  }
  const cost = Number(input.costLkr);
  if (!input.costLkr.trim() || !Number.isFinite(cost) || cost <= 0) {
    errors.costLkr = 'validation.positiveNumber';
  }
  const odo = Number(input.odometerKm);
  if (input.odometerKm.trim() && (!Number.isFinite(odo) || odo < 0)) {
    errors.odometerKm = 'fr23.validation.nonNegative';
  }
  const nextDue = Number(input.nextServiceDueKm);
  if (input.nextServiceDueKm.trim() && (!Number.isFinite(nextDue) || nextDue <= 0)) {
    errors.nextServiceDueKm = 'validation.positiveNumber';
  }
  return errors;
}
