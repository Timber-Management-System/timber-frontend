export type VehicleType = 'HEAVY_TIMBER_LORRY' | 'FLATBED_TRUCK' | 'TRACTOR_TRAILER' | 'CRANE_LOADER_TRUCK';

export type VehicleStatus = 'ACTIVE' | 'IN_WORKSHOP' | 'STANDBY';

export type LicenceClass = 'HEAVY_CE' | 'HEAVY_C' | 'LIGHT_B';

export type DriverDutyStatus = 'ON_DUTY' | 'STANDBY' | 'ON_LEAVE';

export type ComplianceState = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export interface FleetVehicle {
  id: string;
  regNo: string;
  vehicleType: VehicleType;
  capacityLabel: string;
  capacityTons: number;
  assignedDriverId?: string;
  revenueLicenceExpiry: string; // YYYY-MM-DD
  insuranceExpiry: string; // YYYY-MM-DD
  currentOdometerKm: number;
  lastServiceOdometerKm: number;
  nextServiceDueKm: number;
  status: VehicleStatus;
  depotLocation: string;
  updatedAt: string;
}

export interface FleetDriver {
  id: string;
  driverCode: string; // e.g. DRV-01
  fullName: string;
  nicOrEmployeeId: string;
  licenceNo: string; // e.g. DL-88412
  licenceClass: LicenceClass;
  licenceExpiry: string; // YYYY-MM-DD
  assignedVehicleId?: string;
  contactPhone: string;
  dutyStatus: DriverDutyStatus;
  updatedAt: string;
}

export interface FuelLogRecord {
  id: string;
  vehicleId: string;
  driverId?: string;
  tripRef?: string;
  date: string; // YYYY-MM-DD
  recordedAt: string; // ISO
  odometerKm: number;
  previousOdometerKm: number;
  liters: number;
  totalCostLkr: number;
  unitPriceLkr: number;
  efficiencyKmPerL: number;
  stationNotes: string;
  status: 'VERIFIED';
}

export type ServiceType =
  | 'SCHEDULED_SERVICE'
  | 'BRAKE_SUSPENSION'
  | 'TYRE_REPLACEMENT'
  | 'TRANSMISSION_OIL'
  | 'CRANE_HYDRAULIC'
  | 'EMERGENCY_REPAIR';

export interface MaintenanceLogRecord {
  id: string;
  vehicleId: string;
  driverId?: string;
  serviceType: ServiceType;
  date: string; // YYYY-MM-DD
  recordedAt: string; // ISO
  odometerKm: number;
  nextServiceDueKm: number;
  workshopInvoiceNo: string;
  description: string;
  costLkr: number;
  status: 'VERIFIED';
}

export type FleetTab = 'VEHICLES' | 'DRIVERS' | 'MAINTENANCE' | 'FUEL';

export type VehicleStatusFilter = 'ALL' | VehicleStatus | 'EXPIRING_SOON';

export type DriverStatusFilter = 'ALL' | ComplianceState | DriverDutyStatus;

export interface SaveVehicleInput {
  id?: string;
  regNo: string;
  vehicleType: VehicleType;
  capacityLabel: string;
  assignedDriverId?: string;
  revenueLicenceExpiry: string;
  insuranceExpiry: string;
  currentOdometerKm?: string;
  nextServiceDueKm: string;
  status: VehicleStatus;
  depotLocation?: string;
}

export interface SaveDriverInput {
  id?: string;
  fullName: string;
  nicOrEmployeeId: string;
  licenceNo: string;
  licenceClass: LicenceClass;
  licenceExpiry: string;
  assignedVehicleId?: string;
  contactPhone: string;
  dutyStatus: DriverDutyStatus;
}

export interface LogFuelInput {
  vehicleId: string;
  tripRef: string;
  date: string;
  odometerKm: string;
  liters: string;
  totalCostLkr: string;
  stationNotes: string;
}

export interface LogMaintenanceInput {
  vehicleId: string;
  serviceType: ServiceType;
  date: string;
  odometerKm: string;
  nextServiceDueKm: string;
  workshopInvoiceNo: string;
  description: string;
  costLkr: string;
  markVehicleActive: boolean;
}

export interface ExpiryAlertItem {
  id: string;
  kind: 'VEHICLE' | 'DRIVER';
  targetId: string;
  title: string;
  subtitle: string;
  daysRemaining: number;
  state: ComplianceState;
  expiryDate: string;
}

export interface FleetKpis {
  totalVehicles: number;
  activeVehicles: number;
  workshopVehicles: number;
  totalDrivers: number;
  onDutyDrivers: number;
  expiringLicencesCount: number;
  dueForServiceCount: number;
  monthlyFuelLkr: number;
  monthlyMaintenanceLkr: number;
  monthlyTotalLkr: number;
}
