import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { MockApiError, mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { computeFuelMetrics } from '../schemas/fleet.schema';
import type {
  FleetDriver,
  FleetVehicle,
  FuelLogRecord,
  LogFuelInput,
  LogMaintenanceInput,
  MaintenanceLogRecord,
  SaveDriverInput,
  SaveVehicleInput,
} from '../types/fleet.types';

const MOCK_KEY = 'fr23-fleet-management:v1';
const ENDPOINT = '/transport/vehicles-drivers';

export interface FleetStoreState {
  vehicles: FleetVehicle[];
  drivers: FleetDriver[];
  fuelLogs: FuelLogRecord[];
  maintenanceLogs: MaintenanceLogRecord[];
}

function dateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(d);
}

function currentMonthDay(dayOfMonth: number): string {
  const now = new Date();
  const safeDay = Math.min(dayOfMonth, now.getDate());
  const d = new Date(now.getFullYear(), now.getMonth(), Math.max(1, safeDay));
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(d);
}

function isoOffset(daysOffset: number, hours: number, minutes: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function seedFleetState(): FleetStoreState {
  const nowIso = new Date().toISOString();

  const drivers: FleetDriver[] = [
    {
      id: 'drv-01',
      driverCode: 'DRV-01',
      fullName: 'S. Silva',
      nicOrEmployeeId: 'EMP-101 · 861420912V',
      licenceNo: 'DL-88412',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(22),
      assignedVehicleId: 'veh-01',
      contactPhone: '+94 77 412 8890',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-02',
      driverCode: 'DRV-02',
      fullName: 'K. Perera',
      nicOrEmployeeId: 'EMP-102 · 882190441V',
      licenceNo: 'DL-55210',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(420),
      assignedVehicleId: 'veh-02',
      contactPhone: '+94 77 305 1142',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-03',
      driverCode: 'DRV-03',
      fullName: 'R. Bandara',
      nicOrEmployeeId: 'EMP-103 · 840912334V',
      licenceNo: 'DL-99104',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(610),
      assignedVehicleId: 'veh-03',
      contactPhone: '+94 71 640 2219',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-04',
      driverCode: 'DRV-04',
      fullName: 'P. Wickramasinghe',
      nicOrEmployeeId: 'EMP-104 · 871140520V',
      licenceNo: 'DL-44019',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(340),
      assignedVehicleId: 'veh-04',
      contactPhone: '+94 71 778 9023',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-05',
      driverCode: 'DRV-05',
      fullName: 'M. Fernando',
      nicOrEmployeeId: 'EMP-105 · 901280711V',
      licenceNo: 'DL-90214',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(730),
      contactPhone: '+94 76 310 5542',
      dutyStatus: 'STANDBY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-06',
      driverCode: 'DRV-06',
      fullName: 'M. Bandara',
      nicOrEmployeeId: 'EMP-106 · 893041189V',
      licenceNo: 'DL-33108',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(290),
      assignedVehicleId: 'veh-05',
      contactPhone: '+94 76 554 9021',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-07',
      driverCode: 'DRV-07',
      fullName: 'R. Jayasuriya',
      nicOrEmployeeId: 'EMP-107 · 852019440V',
      licenceNo: 'DL-67431',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(510),
      assignedVehicleId: 'veh-06',
      contactPhone: '+94 71 221 7740',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-08',
      driverCode: 'DRV-08',
      fullName: 'D. Senanayake',
      nicOrEmployeeId: 'EMP-108 · 911092345V',
      licenceNo: 'DL-71204',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(380),
      assignedVehicleId: 'veh-07',
      contactPhone: '+94 71 890 2231',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-09',
      driverCode: 'DRV-09',
      fullName: 'T. Gunasekara',
      nicOrEmployeeId: 'EMP-109 · 831450981V',
      licenceNo: 'DL-59802',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(460),
      assignedVehicleId: 'veh-08',
      contactPhone: '+94 77 912 3401',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-10',
      driverCode: 'DRV-10',
      fullName: 'A. Herath',
      nicOrEmployeeId: 'EMP-110 · 873120455V',
      licenceNo: 'DL-61920',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(315),
      assignedVehicleId: 'veh-09',
      contactPhone: '+94 77 623 4490',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-11',
      driverCode: 'DRV-11',
      fullName: 'H. Wijeratne',
      nicOrEmployeeId: 'EMP-111 · 890142778V',
      licenceNo: 'DL-48102',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(540),
      assignedVehicleId: 'veh-10',
      contactPhone: '+94 77 109 8821',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-12',
      driverCode: 'DRV-12',
      fullName: 'G. Liyanage',
      nicOrEmployeeId: 'EMP-112 · 842901122V',
      licenceNo: 'DL-52911',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(405),
      assignedVehicleId: 'veh-11',
      contactPhone: '+94 76 802 1190',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-13',
      driverCode: 'DRV-13',
      fullName: 'N. Jayawardena',
      nicOrEmployeeId: 'EMP-113 · 921184003V',
      licenceNo: 'DL-77315',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(680),
      assignedVehicleId: 'veh-12',
      contactPhone: '+94 77 880 1204',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-14',
      driverCode: 'DRV-14',
      fullName: 'C. Dissanayake',
      nicOrEmployeeId: 'EMP-114 · 860512901V',
      licenceNo: 'DL-64120',
      licenceClass: 'HEAVY_CE',
      licenceExpiry: dateOffset(495),
      assignedVehicleId: 'veh-13',
      contactPhone: '+94 71 452 9901',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-15',
      driverCode: 'DRV-15',
      fullName: 'S. Karunaratne',
      nicOrEmployeeId: 'EMP-115 · 903198221V',
      licenceNo: 'DL-81290',
      licenceClass: 'LIGHT_B',
      licenceExpiry: dateOffset(355),
      assignedVehicleId: 'veh-14',
      contactPhone: '+94 77 519 4022',
      dutyStatus: 'ON_DUTY',
      updatedAt: nowIso,
    },
    {
      id: 'drv-16',
      driverCode: 'DRV-16',
      fullName: 'L. Ekanayake',
      nicOrEmployeeId: 'EMP-116 · 881094512V',
      licenceNo: 'DL-73419',
      licenceClass: 'HEAVY_C',
      licenceExpiry: dateOffset(625),
      contactPhone: '+94 71 998 3102',
      dutyStatus: 'STANDBY',
      updatedAt: nowIso,
    },
  ];

  const vehicles: FleetVehicle[] = [
    {
      id: 'veh-01',
      regNo: 'WP LK-4521',
      vehicleType: 'HEAVY_TIMBER_LORRY',
      capacityLabel: '15 Tons',
      capacityTons: 15,
      assignedDriverId: 'drv-01',
      revenueLicenceExpiry: dateOffset(27),
      insuranceExpiry: dateOffset(195),
      currentOdometerKm: 42500,
      lastServiceOdometerKm: 35000,
      nextServiceDueKm: 45000,
      status: 'ACTIVE',
      depotLocation: 'Central Sawmill Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-02',
      regNo: 'NW HG-8812',
      vehicleType: 'FLATBED_TRUCK',
      capacityLabel: '10 Tons',
      capacityTons: 10,
      assignedDriverId: 'drv-02',
      revenueLicenceExpiry: dateOffset(195),
      insuranceExpiry: dateOffset(240),
      currentOdometerKm: 58200,
      lastServiceOdometerKm: 50000,
      nextServiceDueKm: 60000,
      status: 'ACTIVE',
      depotLocation: 'South Yard',
      updatedAt: nowIso,
    },
    {
      id: 'veh-03',
      regNo: 'CP KA-1904',
      vehicleType: 'TRACTOR_TRAILER',
      capacityLabel: '8 Tons',
      capacityTons: 8,
      assignedDriverId: 'drv-03',
      revenueLicenceExpiry: dateOffset(145),
      insuranceExpiry: dateOffset(210),
      currentOdometerKm: 71400,
      lastServiceOdometerKm: 60000,
      nextServiceDueKm: 70000,
      status: 'IN_WORKSHOP',
      depotLocation: 'Colombo Central Workshop',
      updatedAt: nowIso,
    },
    {
      id: 'veh-04',
      regNo: 'SP QH-3301',
      vehicleType: 'HEAVY_TIMBER_LORRY',
      capacityLabel: '15 Tons',
      capacityTons: 15,
      assignedDriverId: 'drv-04',
      revenueLicenceExpiry: dateOffset(118),
      insuranceExpiry: dateOffset(265),
      currentOdometerKm: 31000,
      lastServiceOdometerKm: 25000,
      nextServiceDueKm: 35000,
      status: 'ACTIVE',
      depotLocation: 'West Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-05',
      regNo: 'WP ND-8842',
      vehicleType: 'CRANE_LOADER_TRUCK',
      capacityLabel: '12 Tons',
      capacityTons: 12,
      assignedDriverId: 'drv-06',
      revenueLicenceExpiry: dateOffset(3),
      insuranceExpiry: dateOffset(180),
      currentOdometerKm: 19800,
      lastServiceOdometerKm: 15000,
      nextServiceDueKm: 25000,
      status: 'ACTIVE',
      depotLocation: 'Central Sawmill Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-06',
      regNo: 'NW PQ-7710',
      vehicleType: 'FLATBED_TRUCK',
      capacityLabel: '10 Tons',
      capacityTons: 10,
      assignedDriverId: 'drv-07',
      revenueLicenceExpiry: dateOffset(170),
      insuranceExpiry: dateOffset(210),
      currentOdometerKm: 44100,
      lastServiceOdometerKm: 40000,
      nextServiceDueKm: 50000,
      status: 'ACTIVE',
      depotLocation: 'Kurunegala Yard',
      updatedAt: nowIso,
    },
    {
      id: 'veh-07',
      regNo: 'SG KA-5109',
      vehicleType: 'HEAVY_TIMBER_LORRY',
      capacityLabel: '15 Tons',
      capacityTons: 15,
      assignedDriverId: 'drv-08',
      revenueLicenceExpiry: dateOffset(220),
      insuranceExpiry: dateOffset(290),
      currentOdometerKm: 88340,
      lastServiceOdometerKm: 80000,
      nextServiceDueKm: 90000,
      status: 'ACTIVE',
      depotLocation: 'Ratnapura Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-08',
      regNo: 'WP HG-2044',
      vehicleType: 'HEAVY_TIMBER_LORRY',
      capacityLabel: '15 Tons',
      capacityTons: 15,
      assignedDriverId: 'drv-09',
      revenueLicenceExpiry: dateOffset(160),
      insuranceExpiry: dateOffset(200),
      currentOdometerKm: 104120,
      lastServiceOdometerKm: 95000,
      nextServiceDueKm: 105000,
      status: 'ACTIVE',
      depotLocation: 'West Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-09',
      regNo: 'CP JB-9012',
      vehicleType: 'FLATBED_TRUCK',
      capacityLabel: '10 Tons',
      capacityTons: 10,
      assignedDriverId: 'drv-10',
      revenueLicenceExpiry: dateOffset(245),
      insuranceExpiry: dateOffset(310),
      currentOdometerKm: 78500,
      lastServiceOdometerKm: 70000,
      nextServiceDueKm: 80000,
      status: 'ACTIVE',
      depotLocation: 'South Yard',
      updatedAt: nowIso,
    },
    {
      id: 'veh-10',
      regNo: 'WP LM-6120',
      vehicleType: 'CRANE_LOADER_TRUCK',
      capacityLabel: '12 Tons',
      capacityTons: 12,
      assignedDriverId: 'drv-11',
      revenueLicenceExpiry: dateOffset(135),
      insuranceExpiry: dateOffset(190),
      currentOdometerKm: 64200,
      lastServiceOdometerKm: 55000,
      nextServiceDueKm: 65000,
      status: 'IN_WORKSHOP',
      depotLocation: 'Colombo Central Workshop',
      updatedAt: nowIso,
    },
    {
      id: 'veh-11',
      regNo: 'SP CA-1904',
      vehicleType: 'TRACTOR_TRAILER',
      capacityLabel: '8 Tons',
      capacityTons: 8,
      assignedDriverId: 'drv-12',
      revenueLicenceExpiry: dateOffset(210),
      insuranceExpiry: dateOffset(250),
      currentOdometerKm: 51900,
      lastServiceOdometerKm: 45000,
      nextServiceDueKm: 55000,
      status: 'ACTIVE',
      depotLocation: 'West Depot',
      updatedAt: nowIso,
    },
    {
      id: 'veh-12',
      regNo: 'CP GA-1092',
      vehicleType: 'FLATBED_TRUCK',
      capacityLabel: '10 Tons',
      capacityTons: 10,
      assignedDriverId: 'drv-13',
      revenueLicenceExpiry: dateOffset(300),
      insuranceExpiry: dateOffset(330),
      currentOdometerKm: 50400,
      lastServiceOdometerKm: 50000,
      nextServiceDueKm: 60000,
      status: 'ACTIVE',
      depotLocation: 'South Yard',
      updatedAt: nowIso,
    },
    {
      id: 'veh-13',
      regNo: 'WP KI-3018',
      vehicleType: 'HEAVY_TIMBER_LORRY',
      capacityLabel: '15 Tons',
      capacityTons: 15,
      assignedDriverId: 'drv-14',
      revenueLicenceExpiry: dateOffset(275),
      insuranceExpiry: dateOffset(305),
      currentOdometerKm: 39200,
      lastServiceOdometerKm: 30000,
      nextServiceDueKm: 40000,
      status: 'IN_WORKSHOP',
      depotLocation: 'Pelmadulla Service Bay',
      updatedAt: nowIso,
    },
    {
      id: 'veh-14',
      regNo: 'NW BC-4429',
      vehicleType: 'TRACTOR_TRAILER',
      capacityLabel: '8 Tons',
      capacityTons: 8,
      assignedDriverId: 'drv-15',
      revenueLicenceExpiry: dateOffset(190),
      insuranceExpiry: dateOffset(220),
      currentOdometerKm: 28700,
      lastServiceOdometerKm: 25000,
      nextServiceDueKm: 35000,
      status: 'ACTIVE',
      depotLocation: 'Kurunegala Yard',
      updatedAt: nowIso,
    },
  ];

  // Current-month fuel logs totaling Rs. 360,000 across the fleet
  const fuelLogs: FuelLogRecord[] = [
    {
      id: 'fuel-01',
      vehicleId: 'veh-01',
      driverId: 'drv-01',
      tripRef: 'TRP-014',
      date: currentMonthDay(18),
      recordedAt: isoOffset(0, 8, 30),
      odometerKm: 42500,
      previousOdometerKm: 42262,
      liters: 85,
      totalCostLkr: 28900,
      unitPriceLkr: 340,
      efficiencyKmPerL: 2.8,
      stationNotes: 'Ceypetco Filling Station, Deniyaya - Receipt #4412',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-02',
      vehicleId: 'veh-01',
      driverId: 'drv-01',
      tripRef: 'TRP-008',
      date: currentMonthDay(9),
      recordedAt: isoOffset(-4, 15, 20),
      odometerKm: 42080,
      previousOdometerKm: 41630,
      liters: 163.5,
      totalCostLkr: 55600,
      unitPriceLkr: 340.06,
      efficiencyKmPerL: 2.8,
      stationNotes: 'Lanka IOC Pelmadulla - Receipt #4109',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-03',
      vehicleId: 'veh-02',
      driverId: 'drv-02',
      tripRef: 'TRP-015',
      date: currentMonthDay(17),
      recordedAt: isoOffset(-1, 14, 15),
      odometerKm: 58200,
      previousOdometerKm: 58014,
      liters: 60,
      totalCostLkr: 20400,
      unitPriceLkr: 340,
      efficiencyKmPerL: 3.1,
      stationNotes: 'Ceypetco Matale Bypass - Receipt #3891',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-04',
      vehicleId: 'veh-02',
      driverId: 'drv-02',
      tripRef: 'TRP-005',
      date: currentMonthDay(6),
      recordedAt: isoOffset(-7, 11, 10),
      odometerKm: 57720,
      previousOdometerKm: 57340,
      liters: 122.4,
      totalCostLkr: 41600,
      unitPriceLkr: 339.87,
      efficiencyKmPerL: 3.1,
      stationNotes: 'Ceypetco Kandy Road - Receipt #3612',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-05',
      vehicleId: 'veh-04',
      driverId: 'drv-04',
      tripRef: 'TRP-013',
      date: currentMonthDay(15),
      recordedAt: isoOffset(-2, 10, 0),
      odometerKm: 31000,
      previousOdometerKm: 30692,
      liters: 110,
      totalCostLkr: 37400,
      unitPriceLkr: 340,
      efficiencyKmPerL: 2.8,
      stationNotes: 'Ceypetco Ratnapura Town - Receipt #4021',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-06',
      vehicleId: 'veh-04',
      driverId: 'drv-04',
      tripRef: 'TRP-004',
      date: currentMonthDay(4),
      recordedAt: isoOffset(-9, 16, 40),
      odometerKm: 30450,
      previousOdometerKm: 30100,
      liters: 123.5,
      totalCostLkr: 42000,
      unitPriceLkr: 340.08,
      efficiencyKmPerL: 2.8,
      stationNotes: 'Lanka IOC Avissawella - Receipt #3490',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-07',
      vehicleId: 'veh-05',
      driverId: 'drv-06',
      tripRef: 'TRP-016',
      date: currentMonthDay(14),
      recordedAt: isoOffset(-3, 9, 45),
      odometerKm: 19800,
      previousOdometerKm: 19498,
      liters: 110,
      totalCostLkr: 37400,
      unitPriceLkr: 340,
      efficiencyKmPerL: 2.7,
      stationNotes: 'Ceypetco Hambantota - Receipt #3984',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-08',
      vehicleId: 'veh-05',
      driverId: 'drv-06',
      tripRef: 'TRP-003',
      date: currentMonthDay(3),
      recordedAt: isoOffset(-10, 12, 30),
      odometerKm: 19300,
      previousOdometerKm: 19165,
      liters: 48.8,
      totalCostLkr: 16600,
      unitPriceLkr: 340.16,
      efficiencyKmPerL: 2.8,
      stationNotes: 'Lanka IOC Embilipitiya - Receipt #3310',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-09',
      vehicleId: 'veh-03',
      driverId: 'drv-03',
      tripRef: 'TRP-007',
      date: currentMonthDay(5),
      recordedAt: isoOffset(-8, 13, 15),
      odometerKm: 71350,
      previousOdometerKm: 71050,
      liters: 91.8,
      totalCostLkr: 31200,
      unitPriceLkr: 339.87,
      efficiencyKmPerL: 3.3,
      stationNotes: 'Ceypetco Peradeniya - Receipt #3522',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-10',
      vehicleId: 'veh-06',
      driverId: 'drv-07',
      tripRef: 'TRP-017',
      date: currentMonthDay(12),
      recordedAt: isoOffset(-5, 11, 50),
      odometerKm: 44100,
      previousOdometerKm: 43830,
      liters: 88,
      totalCostLkr: 29900,
      unitPriceLkr: 339.77,
      efficiencyKmPerL: 3.1,
      stationNotes: 'Ceypetco Kurunegala North - Receipt #3778',
      status: 'VERIFIED',
    },
    {
      id: 'fuel-11',
      vehicleId: 'veh-07',
      driverId: 'drv-08',
      tripRef: 'TRP-018',
      date: currentMonthDay(11),
      recordedAt: isoOffset(-6, 7, 45),
      odometerKm: 88340,
      previousOdometerKm: 88180,
      liters: 55.9,
      totalCostLkr: 19000,
      unitPriceLkr: 339.89,
      efficiencyKmPerL: 2.9,
      stationNotes: 'Lanka IOC Ratnapura - Receipt #3701',
      status: 'VERIFIED',
    },
  ];

  // Current-month maintenance logs totaling Rs. 125,000
  const maintenanceLogs: MaintenanceLogRecord[] = [
    {
      id: 'mnt-01',
      vehicleId: 'veh-12',
      driverId: 'drv-13',
      serviceType: 'TRANSMISSION_OIL',
      date: currentMonthDay(15),
      recordedAt: isoOffset(-2, 16, 0),
      odometerKm: 50000,
      nextServiceDueKm: 60000,
      workshopInvoiceNo: 'Authorized Workshop Colombo #INV-4412',
      description: 'Scheduled 50,000 km Transmission & Oil Service',
      costLkr: 45000,
      status: 'VERIFIED',
    },
    {
      id: 'mnt-02',
      vehicleId: 'veh-03',
      driverId: 'drv-03',
      serviceType: 'BRAKE_SUSPENSION',
      date: currentMonthDay(10),
      recordedAt: isoOffset(-5, 14, 30),
      odometerKm: 71400,
      nextServiceDueKm: 80000,
      workshopInvoiceNo: 'Colombo Heavy Diesel #INV-4388',
      description: 'Rear air-brake caliper & leaf spring overhaul',
      costLkr: 48000,
      status: 'VERIFIED',
    },
    {
      id: 'mnt-03',
      vehicleId: 'veh-10',
      driverId: 'drv-11',
      serviceType: 'CRANE_HYDRAULIC',
      date: currentMonthDay(7),
      recordedAt: isoOffset(-7, 11, 20),
      odometerKm: 64200,
      nextServiceDueKm: 75000,
      workshopInvoiceNo: 'Peliyagoda Hydraulics #INV-4309',
      description: 'Loader crane hydraulic hose & seal replacement',
      costLkr: 32000,
      status: 'VERIFIED',
    },
  ];

  return { vehicles, drivers, fuelLogs, maintenanceLogs };
}

function getMockState(): FleetStoreState {
  return readMock<FleetStoreState>(MOCK_KEY, seedFleetState);
}

function saveMockState(state: FleetStoreState): void {
  writeMock(MOCK_KEY, state);
}

export async function fetchFleetData(): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return api.get<FleetStoreState>(ENDPOINT);
  }
  await mockDelay(180);
  return getMockState();
}

export async function saveVehicle(input: SaveVehicleInput): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return input.id
      ? api.put<FleetStoreState>(`${ENDPOINT}/vehicles/${input.id}`, input)
      : api.post<FleetStoreState>(`${ENDPOINT}/vehicles`, input);
  }
  await mockDelay(220);
  const state = getMockState();
  const nowIso = new Date().toISOString();
  const capacityMatch = input.capacityLabel.match(/[\d.]+/);
  const capacityTons = capacityMatch ? Number(capacityMatch[0]) : 10;
  const nextServiceDueKm = Number(input.nextServiceDueKm) || 50000;
  const currentOdometerKm = input.currentOdometerKm?.trim() ? Number(input.currentOdometerKm) : undefined;

  let vehicleId = input.id;
  if (vehicleId) {
    const idx = state.vehicles.findIndex((v) => v.id === vehicleId);
    if (idx < 0) throw new MockApiError('VEHICLE_NOT_FOUND', 404);
    const prev = state.vehicles[idx];
    state.vehicles[idx] = {
      ...prev,
      regNo: input.regNo.trim().toUpperCase(),
      vehicleType: input.vehicleType,
      capacityLabel: input.capacityLabel.trim() || prev.capacityLabel,
      capacityTons,
      assignedDriverId: input.assignedDriverId || undefined,
      revenueLicenceExpiry: input.revenueLicenceExpiry,
      insuranceExpiry: input.insuranceExpiry,
      currentOdometerKm: currentOdometerKm ?? prev.currentOdometerKm,
      nextServiceDueKm,
      status: input.status,
      depotLocation: input.depotLocation?.trim() || prev.depotLocation,
      updatedAt: nowIso,
    };
  } else {
    vehicleId = `veh-${Date.now().toString(36)}`;
    const newVehicle: FleetVehicle = {
      id: vehicleId,
      regNo: input.regNo.trim().toUpperCase(),
      vehicleType: input.vehicleType,
      capacityLabel: input.capacityLabel.trim() || '12 Tons',
      capacityTons,
      assignedDriverId: input.assignedDriverId || undefined,
      revenueLicenceExpiry: input.revenueLicenceExpiry,
      insuranceExpiry: input.insuranceExpiry,
      currentOdometerKm: currentOdometerKm ?? 0,
      lastServiceOdometerKm: currentOdometerKm ?? 0,
      nextServiceDueKm,
      status: input.status,
      depotLocation: input.depotLocation?.trim() || 'Central Sawmill Depot',
      updatedAt: nowIso,
    };
    state.vehicles = [newVehicle, ...state.vehicles];
  }

  // Keep driver<->vehicle link symmetrical
  state.drivers = state.drivers.map((d) => {
    if (d.id === input.assignedDriverId) {
      return { ...d, assignedVehicleId: vehicleId, dutyStatus: 'ON_DUTY', updatedAt: nowIso };
    }
    if (d.assignedVehicleId === vehicleId && d.id !== input.assignedDriverId) {
      return { ...d, assignedVehicleId: undefined, updatedAt: nowIso };
    }
    return d;
  });

  // Also ensure no other vehicle claims this driver
  if (input.assignedDriverId) {
    state.vehicles = state.vehicles.map((v) =>
      v.id !== vehicleId && v.assignedDriverId === input.assignedDriverId
        ? { ...v, assignedDriverId: undefined, updatedAt: nowIso }
        : v,
    );
  }

  saveMockState(state);
  return { ...state };
}

export async function saveDriver(input: SaveDriverInput): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return input.id
      ? api.put<FleetStoreState>(`${ENDPOINT}/drivers/${input.id}`, input)
      : api.post<FleetStoreState>(`${ENDPOINT}/drivers`, input);
  }
  await mockDelay(220);
  const state = getMockState();
  const nowIso = new Date().toISOString();

  let driverId = input.id;
  if (driverId) {
    const idx = state.drivers.findIndex((d) => d.id === driverId);
    if (idx < 0) throw new MockApiError('DRIVER_NOT_FOUND', 404);
    const prev = state.drivers[idx];
    state.drivers[idx] = {
      ...prev,
      fullName: input.fullName.trim(),
      nicOrEmployeeId: input.nicOrEmployeeId.trim() || prev.nicOrEmployeeId,
      licenceNo: input.licenceNo.trim().toUpperCase(),
      licenceClass: input.licenceClass,
      licenceExpiry: input.licenceExpiry,
      assignedVehicleId: input.assignedVehicleId || undefined,
      contactPhone: input.contactPhone.trim() || prev.contactPhone,
      dutyStatus: input.dutyStatus,
      updatedAt: nowIso,
    };
  } else {
    driverId = `drv-${Date.now().toString(36)}`;
    const nextNum = state.drivers.length + 1;
    const newDriver: FleetDriver = {
      id: driverId,
      driverCode: `DRV-${String(nextNum).padStart(2, '0')}`,
      fullName: input.fullName.trim(),
      nicOrEmployeeId: input.nicOrEmployeeId.trim() || `EMP-${100 + nextNum}`,
      licenceNo: input.licenceNo.trim().toUpperCase(),
      licenceClass: input.licenceClass,
      licenceExpiry: input.licenceExpiry,
      assignedVehicleId: input.assignedVehicleId || undefined,
      contactPhone: input.contactPhone.trim() || '+94 77 000 0000',
      dutyStatus: input.dutyStatus,
      updatedAt: nowIso,
    };
    state.drivers = [newDriver, ...state.drivers];
  }

  // Keep vehicle<->driver link symmetrical
  state.vehicles = state.vehicles.map((v) => {
    if (v.id === input.assignedVehicleId) {
      return { ...v, assignedDriverId: driverId, updatedAt: nowIso };
    }
    if (v.assignedDriverId === driverId && v.id !== input.assignedVehicleId) {
      return { ...v, assignedDriverId: undefined, updatedAt: nowIso };
    }
    return v;
  });

  if (input.assignedVehicleId) {
    state.drivers = state.drivers.map((d) =>
      d.id !== driverId && d.assignedVehicleId === input.assignedVehicleId
        ? { ...d, assignedVehicleId: undefined, updatedAt: nowIso }
        : d,
    );
  }

  saveMockState(state);
  return { ...state };
}

export async function logFuelEntry(input: LogFuelInput): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return api.post<FleetStoreState>(`${ENDPOINT}/fuel-logs`, input);
  }
  await mockDelay(220);
  const state = getMockState();
  const idx = state.vehicles.findIndex((v) => v.id === input.vehicleId);
  if (idx < 0) throw new MockApiError('VEHICLE_NOT_FOUND', 404);

  const vehicle = state.vehicles[idx];
  const prevOdo = vehicle.currentOdometerKm;
  const nextOdo = input.odometerKm.trim() ? Number(input.odometerKm) : prevOdo;
  const liters = Number(input.liters);
  const totalCostLkr = Number(input.totalCostLkr);
  const { unitPriceLkr, efficiencyKmPerL } = computeFuelMetrics(liters, totalCostLkr, nextOdo, prevOdo);

  const record: FuelLogRecord = {
    id: `fuel-${Date.now().toString(36)}`,
    vehicleId: vehicle.id,
    driverId: vehicle.assignedDriverId,
    tripRef: input.tripRef.trim() || undefined,
    date: input.date,
    recordedAt: new Date().toISOString(),
    odometerKm: nextOdo,
    previousOdometerKm: prevOdo,
    liters,
    totalCostLkr,
    unitPriceLkr,
    efficiencyKmPerL,
    stationNotes: input.stationNotes.trim() || 'Depot Refuel',
    status: 'VERIFIED',
  };

  state.fuelLogs = [record, ...state.fuelLogs];
  state.vehicles[idx] = {
    ...vehicle,
    currentOdometerKm: Math.max(prevOdo, nextOdo),
    updatedAt: new Date().toISOString(),
  };

  saveMockState(state);
  return { ...state };
}

export async function logMaintenanceEntry(input: LogMaintenanceInput): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return api.post<FleetStoreState>(`${ENDPOINT}/maintenance-logs`, input);
  }
  await mockDelay(220);
  const state = getMockState();
  const idx = state.vehicles.findIndex((v) => v.id === input.vehicleId);
  if (idx < 0) throw new MockApiError('VEHICLE_NOT_FOUND', 404);

  const vehicle = state.vehicles[idx];
  const odoKm = input.odometerKm.trim() ? Number(input.odometerKm) : vehicle.currentOdometerKm;
  const nextDue = input.nextServiceDueKm.trim() ? Number(input.nextServiceDueKm) : odoKm + 10000;
  const costLkr = Number(input.costLkr);

  const record: MaintenanceLogRecord = {
    id: `mnt-${Date.now().toString(36)}`,
    vehicleId: vehicle.id,
    driverId: vehicle.assignedDriverId,
    serviceType: input.serviceType,
    date: input.date,
    recordedAt: new Date().toISOString(),
    odometerKm: odoKm,
    nextServiceDueKm: nextDue,
    workshopInvoiceNo: input.workshopInvoiceNo.trim() || `WS-${Date.now().toString().slice(-4)}`,
    description: input.description.trim() || 'Scheduled fleet maintenance',
    costLkr,
    status: 'VERIFIED',
  };

  state.maintenanceLogs = [record, ...state.maintenanceLogs];
  state.vehicles[idx] = {
    ...vehicle,
    currentOdometerKm: Math.max(vehicle.currentOdometerKm, odoKm),
    lastServiceOdometerKm: odoKm,
    nextServiceDueKm: nextDue,
    status: input.markVehicleActive ? 'ACTIVE' : vehicle.status,
    updatedAt: new Date().toISOString(),
  };

  saveMockState(state);
  return { ...state };
}

export async function renewComplianceLicence(kind: 'VEHICLE' | 'DRIVER', targetId: string): Promise<FleetStoreState> {
  if (!USE_MOCK_API) {
    return api.post<FleetStoreState>(`${ENDPOINT}/renew`, { kind, targetId });
  }
  await mockDelay(200);
  const state = getMockState();
  const nextYear = dateOffset(365);
  const nowIso = new Date().toISOString();

  if (kind === 'VEHICLE') {
    state.vehicles = state.vehicles.map((v) => {
      if (v.id !== targetId) return v;
      return {
        ...v,
        revenueLicenceExpiry: nextYear,
        insuranceExpiry: v.insuranceExpiry < nextYear ? nextYear : v.insuranceExpiry,
        updatedAt: nowIso,
      };
    });
  } else {
    state.drivers = state.drivers.map((d) =>
      d.id === targetId ? { ...d, licenceExpiry: nextYear, updatedAt: nowIso } : d,
    );
  }

  saveMockState(state);
  return { ...state };
}
