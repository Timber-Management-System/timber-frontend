export type TripStatus = 'PLANNED' | 'IN_TRANSIT' | 'DISCREPANCY' | 'DELIVERED';

export type TripStatusFilter = 'ALL' | TripStatus;

export type TripDateRange = 'ALL' | 'THIS_WEEK' | 'THIS_MONTH';

/** One tagged log (QR) on a trip. */
export interface TripLog {
  logId: string;
  treeId: string;
  /** The felling permit the log was cut under (BR-01 / BR-03). */
  fellingPermitRef: string;
  /** False when that felling permit has expired or run out of quota. */
  fellingPermitValid: boolean;
  species: string;
  lengthM: number;
  volumeM3: number;
}

export interface Trip {
  id: string;
  /** e.g. TRP-017 */
  tripCode: string;
  vehicleId: string;
  vehicleNo: string;
  driverId: string;
  driverName: string;
  originSite: string;
  destinationMill: string;
  /** Transport permit reference. Empty on a saved (not yet dispatched) trip. */
  permitRef: string;
  logs: TripLog[];
  /** Set by FR-22 when the trip arrives: how many logs were scanned in. */
  receivedCount?: number;
  volumeM3: number;
  /** ISO date-time */
  departedAt: string;
  status: TripStatus;
  /** Created on dispatch (FR-21 prints it). */
  deliveryNoteNo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TripsListState {
  trips: Trip[];
}

export interface TripListFilters {
  query: string;
  status: TripStatusFilter;
  /** 'ALL' or an origin site name */
  origin: string;
  dateRange: TripDateRange;
}

export interface TripKpis {
  inTransit: number;
  deliveredThisMonth: number;
  discrepancies: number;
  logsInTransit: number;
}

export interface TripPage {
  items: Trip[];
  page: number;
  pageCount: number;
  /** 1-based, 0 when empty */
  from: number;
  to: number;
  total: number;
}

// ---------- Create trip ----------

export interface VehicleOption {
  id: string;
  regNo: string;
  capacityTons: number;
  serviceUpToDate: boolean;
}

export interface DriverOption {
  id: string;
  fullName: string;
  /** YYYY-MM-DD */
  licenceExpiry: string;
}

export interface TripFormOptions {
  vehicles: VehicleOption[];
  drivers: DriverOption[];
  origins: string[];
  destinations: string[];
  /** Tagged logs not yet on any trip. */
  availableLogs: TripLog[];
  nextTripCode: string;
  nextDeliveryNoteNo: string;
}

export interface TripFormInput {
  vehicleId: string;
  driverId: string;
  /** datetime-local value, e.g. 2026-12-10T07:00 */
  departure: string;
  originSite: string;
  destinationMill: string;
  permitRef: string;
  logIds: string[];
}

/** The few FR-08 permit fields the form needs (BR-04). */
export interface PermitOption {
  permitId: string;
  status: string;
  expiryDate: string;
  label: string;
}

export interface DispatchChecks {
  permitValid: boolean;
  licenceValid: boolean;
  serviceUpToDate: boolean;
  logsPermitted: boolean;
  /** True only when every check passed and at least one log is loaded. */
  allPassed: boolean;
}
