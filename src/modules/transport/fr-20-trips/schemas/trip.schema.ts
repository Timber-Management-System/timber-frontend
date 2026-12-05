import type {
  DispatchChecks,
  DriverOption,
  PermitOption,
  Trip,
  TripFormInput,
  TripKpis,
  TripListFilters,
  TripLog,
  TripPage,
  VehicleOption,
} from '../types/trip.types';

export const TRIPS_PAGE_SIZE = 10;

/** Error values are i18n keys (translated by the form). */
export type TripFormErrors = Partial<Record<keyof TripFormInput, string>>;

export type TripSubmitMode = 'SAVE' | 'DISPATCH';

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function sumVolume(logs: TripLog[]): number {
  return round3(logs.reduce((sum, l) => sum + l.volumeM3, 0));
}

/** BR-04 / BR-06: valid = ACTIVE and not past its expiry date. `today` is YYYY-MM-DD. */
export function isPermitValid(
  permit: Pick<PermitOption, 'status' | 'expiryDate'> | undefined,
  today: string,
): boolean {
  if (!permit) return false;
  return permit.status === 'ACTIVE' && permit.expiryDate.slice(0, 10) >= today;
}

export function isLicenceValid(driver: Pick<DriverOption, 'licenceExpiry'> | undefined, today: string): boolean {
  if (!driver) return false;
  return driver.licenceExpiry.slice(0, 10) >= today;
}

/**
 * The four dispatch checks from the wireframe (S-05.2). BR-04: dispatch stays disabled until all pass.
 * The backend repeats these checks. This only gives the user an early, clear answer.
 */
export function evaluateDispatchChecks(args: {
  permit?: PermitOption;
  driver?: DriverOption;
  vehicle?: VehicleOption;
  logs: TripLog[];
  today: string;
}): DispatchChecks {
  const permitValid = isPermitValid(args.permit, args.today);
  const licenceValid = isLicenceValid(args.driver, args.today);
  const serviceUpToDate = args.vehicle?.serviceUpToDate === true;
  const logsPermitted = args.logs.length > 0 && args.logs.every((l) => l.fellingPermitValid);
  return {
    permitValid,
    licenceValid,
    serviceUpToDate,
    logsPermitted,
    allPassed: permitValid && licenceValid && serviceUpToDate && logsPermitted,
  };
}

/** "Save" only needs the basics. "Dispatch" also needs a permit and logs. */
export function validateTripForm(input: TripFormInput, mode: TripSubmitMode): TripFormErrors {
  const errors: TripFormErrors = {};

  if (!input.vehicleId) errors.vehicleId = 'fr20.error.vehicleRequired';
  if (!input.driverId) errors.driverId = 'fr20.error.driverRequired';
  if (!input.departure) errors.departure = 'fr20.error.departureRequired';
  if (!input.originSite) errors.originSite = 'fr20.error.originRequired';
  if (!input.destinationMill) errors.destinationMill = 'fr20.error.destinationRequired';
  if (input.originSite && input.destinationMill && input.originSite === input.destinationMill) {
    errors.destinationMill = 'fr20.error.sameLocation';
  }

  if (mode === 'DISPATCH') {
    if (!input.permitRef) errors.permitRef = 'fr20.error.permitRequired';
    if (input.logIds.length === 0) errors.logIds = 'fr20.error.logsRequired';
  }
  return errors;
}

function maxNumber(values: string[]): number {
  return values.reduce((m, v) => {
    const n = Number(v.replace(/\D/g, ''));
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
}

/** Next trip code, e.g. TRP-017. */
export function nextTripCode(trips: Pick<Trip, 'tripCode'>[]): string {
  return `TRP-${String(maxNumber(trips.map((t) => t.tripCode)) + 1).padStart(3, '0')}`;
}

/** Next delivery note number, e.g. DN-0317. */
export function nextDeliveryNoteNo(trips: Pick<Trip, 'deliveryNoteNo'>[]): string {
  const used = trips.map((t) => t.deliveryNoteNo).filter((n): n is string => Boolean(n));
  return `DN-${String(maxNumber(used) + 1).padStart(4, '0')}`;
}

// ---------- List: dates, filters, KPIs, pages ----------

const DAY_MS = 86_400_000;

function dayNumber(isoDate: string): number {
  return Math.floor(Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`) / DAY_MS);
}

/** Mon-Sun week that contains `today`. Both dates are YYYY-MM-DD. */
export function isInDateRange(iso: string, range: TripListFilters['dateRange'], today: string): boolean {
  if (range === 'ALL') return true;
  if (range === 'THIS_MONTH') return iso.slice(0, 7) === today.slice(0, 7);
  const t = dayNumber(today);
  const weekday = (((t + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday, so Monday = 0
  const start = t - weekday;
  const d = dayNumber(iso);
  return d >= start && d <= start + 6;
}

export function filterTrips(trips: Trip[], filters: TripListFilters, today: string): Trip[] {
  const q = filters.query.trim().toLowerCase();
  return trips.filter((trip) => {
    if (filters.status !== 'ALL' && trip.status !== filters.status) return false;
    if (filters.origin !== 'ALL' && trip.originSite !== filters.origin) return false;
    if (!isInDateRange(trip.departedAt, filters.dateRange, today)) return false;
    if (!q) return true;
    return [trip.tripCode, trip.vehicleNo, trip.driverName].join(' ').toLowerCase().includes(q);
  });
}

export function computeTripKpis(trips: Trip[], today: string): TripKpis {
  const inTransit = trips.filter((t) => t.status === 'IN_TRANSIT');
  return {
    inTransit: inTransit.length,
    deliveredThisMonth: trips.filter(
      (t) => t.status === 'DELIVERED' && isInDateRange(t.departedAt, 'THIS_MONTH', today),
    ).length,
    discrepancies: trips.filter((t) => t.status === 'DISCREPANCY').length,
    logsInTransit: inTransit.reduce((sum, t) => sum + t.logs.length, 0),
  };
}

export function paginateTrips(trips: Trip[], page: number, pageSize = TRIPS_PAGE_SIZE): TripPage {
  const total = trips.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  const items = trips.slice(start, start + pageSize);
  return {
    items,
    page: current,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: start + items.length,
    total,
  };
}
