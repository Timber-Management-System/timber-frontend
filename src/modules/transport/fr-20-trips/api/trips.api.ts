import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { MockApiError, mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { nextDeliveryNoteNo, nextTripCode, sumVolume } from '../schemas/trip.schema';
import type {
  DriverOption,
  Trip,
  TripFormInput,
  TripFormOptions,
  TripLog,
  TripsListState,
  VehicleOption,
} from '../types/trip.types';

const MOCK_KEY = 'fr20-trips:v2';
/**
 * Backend (FR-20): GET /transport/trips (a page of trips), GET /transport/trips/form-options, POST /transport/trips
 * ({...form, dispatch}). Errors: 404 VEHICLE_OR_DRIVER_NOT_FOUND, 409 LOG_UNAVAILABLE (details.logIds),
 * 409 DISPATCH_CHECKS_FAILED (details.failed: permit, licence, service, logs), 422 UNKNOWN_SITE, 422 PERMIT_NOT_FOUND.
 */
const TRIPS_ENDPOINT = '/transport/trips';
const OPTIONS_ENDPOINT = '/transport/trips/form-options';

// ---------- Mock data (used while NEXT_PUBLIC_USE_MOCK_API=true) ----------

const VEHICLES: VehicleOption[] = [
  { id: 'veh-01', regNo: 'WP LK-4512', capacityTons: 10, serviceUpToDate: true },
  { id: 'veh-02', regNo: 'WP LM-2210', capacityTons: 8, serviceUpToDate: true },
  { id: 'veh-03', regNo: 'SG KA-9921', capacityTons: 12, serviceUpToDate: true },
  { id: 'veh-04', regNo: 'NW HG-8812', capacityTons: 6, serviceUpToDate: false }, // service overdue: fails the check
];

const DRIVERS: DriverOption[] = [
  { id: 'drv-01', fullName: 'S. Silva', licenceExpiry: '2028-08-30' },
  { id: 'drv-02', fullName: 'N. Dias', licenceExpiry: '2028-03-15' },
  { id: 'drv-03', fullName: 'R. Kumar', licenceExpiry: '2026-11-01' }, // expired: fails the check
];

const ORIGINS = ['Site A / Lot 4', 'Site A / Lot 7', 'Site B / Lot 2'];
const DESTINATIONS = ['Sawmill 1', 'Yard 2'];

function log(
  logId: string,
  treeId: string,
  permit: string,
  species: string,
  lengthM: number,
  volumeM3: number,
  valid = true,
): TripLog {
  return { logId, treeId, fellingPermitRef: permit, fellingPermitValid: valid, species, lengthM, volumeM3 };
}

/** Tagged logs that can still be loaded (first three match the wireframe). */
const LOG_CATALOG: TripLog[] = [
  log('LOG-101', 'TREE-031', 'PER-010', 'Teak', 2.0, 0.284),
  log('LOG-102', 'TREE-031', 'PER-010', 'Teak', 1.8, 0.21),
  log('LOG-103', 'TREE-031', 'PER-010', 'Teak', 1.2, 0.122),
  log('LOG-104', 'TREE-032', 'PER-010', 'Teak', 2.4, 0.331),
  log('LOG-105', 'TREE-033', 'PER-010', 'Mahogany', 2.2, 0.402),
  log('LOG-106', 'TREE-034', 'PER-011', 'Mahogany', 1.9, 0.356),
  log('LOG-107', 'TREE-035', 'PER-011', 'Hora', 2.1, 0.298),
  log('LOG-108', 'TREE-036', 'PER-011', 'Nadun', 2.6, 0.447),
  log('LOG-109', 'TREE-040', 'PER-004', 'Teak', 2.0, 0.265, false), // felling permit expired: fails the check
];

/** Logs for seeded trips (the real list comes from the backend). */
function syntheticLogs(prefix: string, count: number, totalVolume: number): TripLog[] {
  const each = Math.floor((totalVolume / count) * 1000) / 1000;
  return Array.from({ length: count }, (_, i) => {
    const volume = i === count - 1 ? Math.round((totalVolume - each * (count - 1)) * 1000) / 1000 : each;
    return log(`${prefix}-${String(i + 1).padStart(3, '0')}`, `TREE-${100 + i}`, 'PER-010', i % 2 ? 'Mahogany' : 'Teak', 2.0, volume);
  });
}

function at(daysFromToday: number, hours: number, minutes: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function seedState(): TripsListState {
  const now = new Date().toISOString();
  const base = { createdAt: now, updatedAt: now };
  const trips: Trip[] = [
    {
      ...base, id: 'trip-014', tripCode: 'TRP-014', vehicleId: 'veh-01', vehicleNo: 'WP LK-4512', driverId: 'drv-01',
      driverName: 'S. Silva', originSite: 'Site A', destinationMill: 'Sawmill 1', permitRef: 'TP-0451',
      logs: syntheticLogs('L14', 50, 31.2), receivedCount: 48, volumeM3: 31.2, departedAt: at(-3, 7, 30),
      status: 'DISCREPANCY', deliveryNoteNo: 'DN-0314',
    },
    {
      ...base, id: 'trip-015', tripCode: 'TRP-015', vehicleId: 'veh-02', vehicleNo: 'WP LM-2210', driverId: 'drv-02',
      driverName: 'N. Dias', originSite: 'Site B', destinationMill: 'Sawmill 1', permitRef: 'TP-0452',
      logs: syntheticLogs('L15', 28, 18.4), volumeM3: 18.4, departedAt: at(-1, 6, 50),
      status: 'IN_TRANSIT', deliveryNoteNo: 'DN-0315',
    },
    {
      ...base, id: 'trip-016', tripCode: 'TRP-016', vehicleId: 'veh-03', vehicleNo: 'SG KA-9921', driverId: 'drv-03',
      driverName: 'R. Kumar', originSite: 'Site A', destinationMill: 'Yard 2', permitRef: 'TP-0455',
      logs: [], volumeM3: 0, departedAt: at(1, 7, 0), status: 'PLANNED',
    },
    {
      ...base, id: 'trip-012', tripCode: 'TRP-012', vehicleId: 'veh-01', vehicleNo: 'WP LK-4512', driverId: 'drv-01',
      driverName: 'S. Silva', originSite: 'Site A', destinationMill: 'Sawmill 1', permitRef: 'TP-0448',
      logs: syntheticLogs('L12', 42, 26.0), volumeM3: 26.0, departedAt: at(-6, 7, 10),
      status: 'DELIVERED', deliveryNoteNo: 'DN-0312',
    },
  ];
  return { trips };
}

function getState(): TripsListState {
  return readMock<TripsListState>(MOCK_KEY, seedState);
}

function saveState(state: TripsListState): TripsListState {
  writeMock(MOCK_KEY, state);
  return state;
}

// ---------- API calls ----------

export async function fetchTripsData(): Promise<TripsListState> {
  if (!USE_MOCK_API) {
    return { trips: await api.list<Trip>(TRIPS_ENDPOINT) };
  }
  await mockDelay(180);
  return getState();
}

export async function fetchTripFormOptions(): Promise<TripFormOptions> {
  if (!USE_MOCK_API) {
    return api.get<TripFormOptions>(OPTIONS_ENDPOINT);
  }
  await mockDelay(150);
  const { trips } = getState();
  const used = new Set(trips.flatMap((t) => t.logs.map((l) => l.logId)));
  return {
    vehicles: VEHICLES,
    drivers: DRIVERS,
    origins: ORIGINS,
    destinations: DESTINATIONS,
    availableLogs: LOG_CATALOG.filter((l) => !used.has(l.logId)),
    nextTripCode: nextTripCode(trips),
    nextDeliveryNoteNo: nextDeliveryNoteNo(trips),
  };
}

/** Save as PLANNED, or dispatch (IN_TRANSIT + delivery note). The backend re-checks every rule. */
export async function saveTrip(input: TripFormInput, dispatch: boolean): Promise<Trip> {
  if (!USE_MOCK_API) {
    return api.post<Trip>(TRIPS_ENDPOINT, { ...input, dispatch });
  }
  await mockDelay(250);
  const state = getState();

  const vehicle = VEHICLES.find((v) => v.id === input.vehicleId);
  const driver = DRIVERS.find((d) => d.id === input.driverId);
  if (!vehicle || !driver) throw new MockApiError('VEHICLE_OR_DRIVER_NOT_FOUND', 404);

  const used = new Set(state.trips.flatMap((t) => t.logs.map((l) => l.logId)));
  const logs = LOG_CATALOG.filter((l) => input.logIds.includes(l.logId));
  if (logs.length !== input.logIds.length || logs.some((l) => used.has(l.logId))) {
    throw new MockApiError('LOG_UNAVAILABLE', 409);
  }
  if (dispatch && (!input.permitRef || logs.length === 0 || logs.some((l) => !l.fellingPermitValid))) {
    throw new MockApiError('DISPATCH_CHECKS_FAILED', 409);
  }

  const now = new Date().toISOString();
  const trip: Trip = {
    id: `trip-${Date.now()}`,
    tripCode: nextTripCode(state.trips),
    vehicleId: vehicle.id,
    vehicleNo: vehicle.regNo,
    driverId: driver.id,
    driverName: driver.fullName,
    originSite: input.originSite,
    destinationMill: input.destinationMill,
    permitRef: input.permitRef,
    logs,
    volumeM3: sumVolume(logs),
    departedAt: new Date(input.departure).toISOString(),
    status: dispatch ? 'IN_TRANSIT' : 'PLANNED',
    deliveryNoteNo: dispatch ? nextDeliveryNoteNo(state.trips) : undefined,
    createdAt: now,
    updatedAt: now,
  };
  saveState({ trips: [trip, ...state.trips] });
  return trip;
}
