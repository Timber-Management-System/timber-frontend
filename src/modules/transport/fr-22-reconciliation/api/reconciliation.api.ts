import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { MockApiError, mockDelay, readMock, writeMock } from '@/shared/lib/mock-store';

import { computeTripMetrics, evaluateBr11Tolerance } from '../schemas/reconciliation.schema';
import type {
  ConfirmArrivalInput,
  LogCheckpointInput,
  SubmitReconciliationInput,
  TransportTrip,
  TripCheckpoint,
  TripLogItem,
} from '../types/reconciliation.types';

const MOCK_KEY = 'fr22-reconciliation-trips:v1';

/**
 * Backend (FR-22): GET (a page of trips on the road or arrived), POST /{tripId}/checkpoints/{id}/pass, POST /{tripId}/arrive,
 * PATCH /{tripId}/logs/{logId}, POST /{tripId}/reconcile. The reconciliation records (BR-07 approval) are on
 * /transport/reconciliation/records.
 */
const ENDPOINT = '/transport/reconciliation/trips';

function isoAt(daysOffset: number, hours: number, minutes: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

const SPECIES_POOL = ['Teak (Grade A)', 'Mahogany', 'Jak', 'Nadun', 'Satinwood'] as const;

/**
 * Builds deterministic manifest logs whose total volume equals `targetTotalM3` exactly.
 * Optional `overrides` lets specific log IDs use exact volumes and scan status (e.g. LOG-042, LOG-049).
 */
function buildManifest(
  prefix: string,
  count: number,
  targetTotalM3: number,
  loadedAt: string,
  scanBaseIso: string,
  allScanned: boolean,
  missingMap: Record<string, { species: string; volumeM3: number }> = {},
): TripLogItem[] {
  const volumes: number[] = [0.65, 0.72, 0.58, 0.61, 0.64, 0.55, 0.69, 0.59, 0.63, 0.66];
  const logs: TripLogItem[] = [];
  let runningSum = 0;

  for (let i = 1; i <= count; i++) {
    const logId = `${prefix}-${String(i).padStart(3, '0')}`;
    const override = missingMap[logId];
    const species = override ? override.species : SPECIES_POOL[(i - 1) % SPECIES_POOL.length];
    const volumeM3 = override ? override.volumeM3 : volumes[(i - 1) % volumes.length];
    runningSum = Math.round((runningSum + volumeM3) * 100) / 100;

    const isMissing = Boolean(override) || !allScanned;
    const scanDate = new Date(new Date(scanBaseIso).getTime() + i * 45_000);

    logs.push({
      logId,
      species,
      volumeM3,
      barkBasis: 'UNDER_BARK',
      loadedAt,
      received: !isMissing,
      scannedAt: isMissing ? undefined : scanDate.toISOString(),
      scannedBy: isMissing ? undefined : 'Dilini Fernando (Yard Manager)',
    });
  }

  // Adjust the first non-overridden log so the manifest sum matches targetTotalM3 cleanly.
  const diff = Math.round((targetTotalM3 - runningSum) * 100) / 100;
  if (diff !== 0) {
    const adjustTarget = logs.find((l) => !missingMap[l.logId]);
    if (adjustTarget) {
      adjustTarget.volumeM3 = Math.round((adjustTarget.volumeM3 + diff) * 100) / 100;
    }
  }

  return logs;
}

function makeCheckpoints(
  origin: string,
  cp1: string,
  cp2: string,
  mill: string,
  passedCount: number,
  departIso: string,
): TripCheckpoint[] {
  const baseMs = new Date(departIso).getTime();
  const defs: Array<{
    kind: TripCheckpoint['kind'];
    name: string;
    location: string;
    officer: string;
    gps: string;
    note: string;
  }> = [
    {
      kind: 'ORIGIN',
      name: `${origin} Departure`,
      location: origin,
      officer: 'A. Ratnayake (Forest Sup)',
      gps: '6.3692° N, 80.4201° E',
      note: 'Manifest & QR tags verified at loading bay',
    },
    {
      kind: 'CHECKPOINT_1',
      name: cp1,
      location: cp1,
      officer: 'R. Jayasinghe (Forest Guard)',
      gps: '6.3412° N, 80.5621° E',
      note: 'Permit PER ref & timber seal checked',
    },
    {
      kind: 'CHECKPOINT_2',
      name: cp2,
      location: cp2,
      officer: 'L. Wijesinghe (Weighbridge)',
      gps: '6.6218° N, 80.5470° E',
      note: 'Axle weight & load manifest cleared',
    },
    {
      kind: 'DESTINATION',
      name: `${mill} Gate`,
      location: mill,
      officer: 'Dilini Fernando (Yard Manager)',
      gps: '6.9271° N, 79.8612° E',
      note: 'Vehicle arrived at unloading bay',
    },
  ];

  return defs.map((d, idx) => {
    const stepNumber = idx + 1;
    const status: TripCheckpoint['status'] =
      stepNumber <= passedCount ? 'PASSED' : stepNumber === passedCount + 1 ? 'ACTIVE' : 'PENDING';
    return {
      id: `cp-${stepNumber}`,
      stepNumber,
      kind: d.kind,
      name: d.name,
      location: d.location,
      status,
      passedAt: status === 'PASSED' ? new Date(baseMs + idx * 75 * 60_000).toISOString() : undefined,
      officerName: status === 'PASSED' ? d.officer : undefined,
      gpsCoords: status === 'PASSED' ? d.gps : undefined,
      note: status === 'PASSED' ? d.note : undefined,
    };
  });
}

function seedTrips(): TransportTrip[] {
  const t14Depart = isoAt(0, 6, 15);
  const t14Arrive = isoAt(0, 10, 5);
  const t14Logs = buildManifest('LOG', 50, 31.5, t14Depart, t14Arrive, true, {
    'LOG-042': { species: 'Teak (Grade A)', volumeM3: 0.68 },
    'LOG-049': { species: 'Jak', volumeM3: 0.62 },
  });
  // Ensure first rows show recognizable wireframe examples cleanly:
  if (t14Logs[0]) {
    t14Logs[0].logId = 'LOG-001';
    t14Logs[0].species = 'Teak (Grade A)';
  }
  if (t14Logs[11]) {
    t14Logs[11].species = 'Mahogany';
  }

  const t18Depart = isoAt(0, 5, 45);
  const t18Arrive = isoAt(0, 9, 30);

  const t15Depart = isoAt(0, 7, 10);
  const t16Depart = isoAt(0, 8, 20);
  const t17Depart = isoAt(0, 6, 40);

  const t11Depart = isoAt(-1, 6, 30);
  const t11Arrive = isoAt(-1, 11, 15);
  const t11Logs = buildManifest('LOG-1', 36, 22.8, t11Depart, t11Arrive, true, {
    'LOG-1-018': { species: 'Nadun', volumeM3: 0.71 },
  });
  const t11Metrics = computeTripMetrics(t11Logs);

  const t09Depart = isoAt(-1, 7, 0);
  const t09Arrive = isoAt(-1, 12, 20);
  const t09Logs = buildManifest('LOG-2', 44, 27.6, t09Depart, t09Arrive, true, {
    'LOG-2-004': { species: 'Teak (Grade A)', volumeM3: 0.66 },
    'LOG-2-009': { species: 'Mahogany', volumeM3: 0.64 },
  });
  const t09Metrics = computeTripMetrics(t09Logs);

  const t13Depart = isoAt(-1, 5, 50);
  const t13Arrive = isoAt(-1, 10, 40);
  const t13Logs = buildManifest('LOG-3', 60, 38.4, t13Depart, t13Arrive, true);
  const t13Metrics = computeTripMetrics(t13Logs);

  const t12Depart = isoAt(-2, 6, 15);
  const t12Arrive = isoAt(-2, 10, 50);
  const t12Logs = buildManifest('LOG-4', 40, 25.6, t12Depart, t12Arrive, true);
  const t12Metrics = computeTripMetrics(t12Logs);

  const t10Depart = isoAt(-3, 6, 45);
  const t10Arrive = isoAt(-3, 11, 35);
  const t10Logs = buildManifest('LOG-5', 32, 20.8, t10Depart, t10Arrive, true);
  const t10Metrics = computeTripMetrics(t10Logs);

  return [
    {
      id: 'trp-014',
      tripCode: 'TRP-014',
      vehicleNo: 'WP LK-4521',
      driverName: 'S. Silva',
      driverPhone: '+94 77 412 8890',
      permitRef: 'PER-010',
      originSite: 'Sinharaja Lot B',
      destinationMill: 'Central Sawmill',
      routeLabel: 'Sinharaja Lot B → Central Sawmill',
      departedAt: t14Depart,
      etaAt: isoAt(0, 10, 15),
      arrivedAt: t14Arrive,
      odometerKm: 142860,
      arrivalNote: 'Arrived at Central Sawmill Bay 2; 2 QR tags pending physical verification.',
      sawmillReceiver: 'Dilini Fernando (Yard Manager)',
      onTime: true,
      status: 'ARRIVED_PENDING',
      checkpoints: makeCheckpoints(
        'Sinharaja Lot B',
        'Deniyaya Forest Gate',
        'Pelmadulla Weighbridge',
        'Central Sawmill',
        4,
        t14Depart,
      ),
      logs: t14Logs,
    },
    {
      id: 'trp-018',
      tripCode: 'TRP-018',
      vehicleNo: 'SG KA-5109',
      driverName: 'D. Senanayake',
      driverPhone: '+94 71 890 2231',
      permitRef: 'PER-016',
      originSite: 'Sinharaja Lot B',
      destinationMill: 'Central Sawmill',
      routeLabel: 'Sinharaja Lot B → Central Sawmill',
      departedAt: t18Depart,
      etaAt: isoAt(0, 9, 45),
      arrivedAt: t18Arrive,
      odometerKm: 88340,
      arrivalNote: 'All seals intact; unloaded at Bay 1.',
      sawmillReceiver: 'Dilini Fernando (Yard Manager)',
      onTime: true,
      status: 'ARRIVED_PENDING',
      checkpoints: makeCheckpoints(
        'Sinharaja Lot B',
        'Deniyaya Forest Gate',
        'Pelmadulla Weighbridge',
        'Central Sawmill',
        4,
        t18Depart,
      ),
      logs: buildManifest('LOG-8', 30, 19.2, t18Depart, t18Arrive, true),
    },
    {
      id: 'trp-015',
      tripCode: 'TRP-015',
      vehicleNo: 'CP GA-3392',
      driverName: 'K. Perera',
      driverPhone: '+94 77 305 1142',
      permitRef: 'PER-012',
      originSite: 'Knuckles Block 4',
      destinationMill: 'South Yard',
      routeLabel: 'Knuckles Block 4 → South Yard',
      departedAt: t15Depart,
      etaAt: isoAt(0, 12, 30),
      onTime: true,
      status: 'IN_TRANSIT',
      checkpoints: makeCheckpoints(
        'Knuckles Block 4',
        'Udadumbara Checkpost',
        'Matale Weighbridge',
        'South Yard',
        2,
        t15Depart,
      ),
      logs: buildManifest('LOG-7', 35, 22.4, t15Depart, t15Depart, false),
    },
    {
      id: 'trp-016',
      tripCode: 'TRP-016',
      vehicleNo: 'WP ND-8842',
      driverName: 'M. Bandara',
      driverPhone: '+94 76 554 9021',
      permitRef: 'PER-014',
      originSite: 'Yala Buffer Sec C',
      destinationMill: 'Central Sawmill',
      routeLabel: 'Yala Buffer Sec C → Central Sawmill',
      departedAt: t16Depart,
      etaAt: isoAt(0, 14, 0),
      onTime: true,
      status: 'IN_TRANSIT',
      checkpoints: makeCheckpoints(
        'Yala Buffer Sec C',
        'Hambantota Checkpost',
        'Embilipitiya Weighbridge',
        'Central Sawmill',
        1,
        t16Depart,
      ),
      logs: buildManifest('LOG-6', 42, 26.8, t16Depart, t16Depart, false),
    },
    {
      id: 'trp-017',
      tripCode: 'TRP-017',
      vehicleNo: 'NW PQ-7710',
      driverName: 'R. Jayasuriya',
      driverPhone: '+94 71 221 7740',
      permitRef: 'PER-015',
      originSite: 'Kurunegala Coupe 2',
      destinationMill: 'Central Sawmill',
      routeLabel: 'Kurunegala Coupe 2 → Central Sawmill',
      departedAt: t17Depart,
      etaAt: isoAt(0, 11, 45),
      onTime: true,
      status: 'IN_TRANSIT',
      checkpoints: makeCheckpoints(
        'Kurunegala Coupe 2',
        'Mawathagama Forest Gate',
        'Kurunegala Weighbridge',
        'Central Sawmill',
        3,
        t17Depart,
      ),
      logs: buildManifest('LOG-9', 28, 18.1, t17Depart, t17Depart, false),
    },
    {
      id: 'trp-011',
      tripCode: 'TRP-011',
      vehicleNo: 'WP HG-2044',
      driverName: 'T. Gunasekara',
      driverPhone: '+94 77 912 3401',
      permitRef: 'PER-008',
      originSite: 'Deniyaya Coupe 1',
      destinationMill: 'West Depot',
      routeLabel: 'Deniyaya Coupe 1 → West Depot',
      departedAt: t11Depart,
      etaAt: isoAt(-1, 10, 45),
      arrivedAt: t11Arrive,
      odometerKm: 204120,
      sawmillReceiver: 'C. Pathirana (Depot Lead)',
      onTime: false,
      status: 'DISCREPANCY_FLAGGED',
      checkpoints: makeCheckpoints(
        'Deniyaya Coupe 1',
        'Deniyaya Forest Gate',
        'Galle Road Weighbridge',
        'West Depot',
        4,
        t11Depart,
      ),
      logs: t11Logs,
      reconciliation: {
        submittedAt: isoAt(-1, 11, 40),
        submittedBy: 'Nuwan (Transport Coordinator)',
        status: 'FLAGGED',
        investigationCategory: 'MISSING_IN_TRANSIT',
        investigationNote:
          'LOG-1-018 absent on physical yard tally; Pelmadulla weighbridge note requested for follow-up.',
        missingLogIds: ['LOG-1-018'],
        loadedCount: t11Metrics.loadedCount,
        receivedCount: t11Metrics.receivedCount,
        loadedVolumeM3: t11Metrics.loadedVolumeM3,
        receivedVolumeM3: t11Metrics.receivedVolumeM3,
        varianceCount: t11Metrics.missingCount,
        varianceVolumeM3: t11Metrics.varianceVolumeM3,
      },
    },
    {
      id: 'trp-009',
      tripCode: 'TRP-009',
      vehicleNo: 'CP JB-9012',
      driverName: 'A. Herath',
      driverPhone: '+94 77 623 4490',
      permitRef: 'PER-006',
      originSite: 'Knuckles Block 4',
      destinationMill: 'South Yard',
      routeLabel: 'Knuckles Block 4 → South Yard',
      departedAt: t09Depart,
      etaAt: isoAt(-1, 12, 30),
      arrivedAt: t09Arrive,
      odometerKm: 178500,
      sawmillReceiver: 'K. Mendis (Yard Sup)',
      onTime: true,
      status: 'DISCREPANCY_FLAGGED',
      checkpoints: makeCheckpoints(
        'Knuckles Block 4',
        'Udadumbara Checkpost',
        'Matale Weighbridge',
        'South Yard',
        4,
        t09Depart,
      ),
      logs: t09Logs,
      reconciliation: {
        submittedAt: isoAt(-1, 12, 55),
        submittedBy: 'Nuwan (Transport Coordinator)',
        status: 'FLAGGED',
        investigationCategory: 'QR_DAMAGED',
        investigationNote: 'Two logs arrived without readable QR tags during heavy rain; timber inspection scheduled.',
        missingLogIds: ['LOG-2-004', 'LOG-2-009'],
        loadedCount: t09Metrics.loadedCount,
        receivedCount: t09Metrics.receivedCount,
        loadedVolumeM3: t09Metrics.loadedVolumeM3,
        receivedVolumeM3: t09Metrics.receivedVolumeM3,
        varianceCount: t09Metrics.missingCount,
        varianceVolumeM3: t09Metrics.varianceVolumeM3,
      },
    },
    {
      id: 'trp-013',
      tripCode: 'TRP-013',
      vehicleNo: 'SP QH-3301',
      driverName: 'P. Wickramasinghe',
      driverPhone: '+94 71 778 9023',
      permitRef: 'PER-009',
      originSite: 'Ratnapura Lot 1',
      destinationMill: 'West Depot',
      routeLabel: 'Ratnapura Lot 1 → West Depot',
      departedAt: t13Depart,
      etaAt: isoAt(-1, 11, 0),
      arrivedAt: t13Arrive,
      odometerKm: 95410,
      sawmillReceiver: 'C. Pathirana (Depot Lead)',
      onTime: true,
      status: 'RECONCILED_MATCHED',
      checkpoints: makeCheckpoints(
        'Ratnapura Lot 1',
        'Kuruwita Forest Gate',
        'Avissawella Weighbridge',
        'West Depot',
        4,
        t13Depart,
      ),
      logs: t13Logs,
      reconciliation: {
        submittedAt: isoAt(-1, 11, 15),
        submittedBy: 'Nuwan (Transport Coordinator)',
        status: 'MATCHED',
        investigationNote: 'All 60 logs QR-verified at West Depot gate.',
        missingLogIds: [],
        loadedCount: t13Metrics.loadedCount,
        receivedCount: t13Metrics.receivedCount,
        loadedVolumeM3: t13Metrics.loadedVolumeM3,
        receivedVolumeM3: t13Metrics.receivedVolumeM3,
        varianceCount: 0,
        varianceVolumeM3: 0,
      },
    },
    {
      id: 'trp-012',
      tripCode: 'TRP-012',
      vehicleNo: 'WP LM-6120',
      driverName: 'H. Wijeratne',
      driverPhone: '+94 77 109 8821',
      permitRef: 'PER-007',
      originSite: 'Ratnapura Lot 1',
      destinationMill: 'Central Sawmill',
      routeLabel: 'Ratnapura Lot 1 → Central Sawmill',
      departedAt: t12Depart,
      etaAt: isoAt(-2, 11, 0),
      arrivedAt: t12Arrive,
      odometerKm: 131200,
      sawmillReceiver: 'Dilini Fernando (Yard Manager)',
      onTime: true,
      status: 'RECONCILED_MATCHED',
      checkpoints: makeCheckpoints(
        'Ratnapura Lot 1',
        'Kuruwita Forest Gate',
        'Avissawella Weighbridge',
        'Central Sawmill',
        4,
        t12Depart,
      ),
      logs: t12Logs,
      reconciliation: {
        submittedAt: isoAt(-2, 11, 20),
        submittedBy: 'Nuwan (Transport Coordinator)',
        status: 'MATCHED',
        missingLogIds: [],
        loadedCount: t12Metrics.loadedCount,
        receivedCount: t12Metrics.receivedCount,
        loadedVolumeM3: t12Metrics.loadedVolumeM3,
        receivedVolumeM3: t12Metrics.receivedVolumeM3,
        varianceCount: 0,
        varianceVolumeM3: 0,
      },
    },
    {
      id: 'trp-010',
      tripCode: 'TRP-010',
      vehicleNo: 'SP CA-1904',
      driverName: 'G. Liyanage',
      driverPhone: '+94 76 802 1190',
      permitRef: 'PER-005',
      originSite: 'Yala Buffer Sec C',
      destinationMill: 'West Depot',
      routeLabel: 'Yala Buffer Sec C → West Depot',
      departedAt: t10Depart,
      etaAt: isoAt(-3, 12, 0),
      arrivedAt: t10Arrive,
      odometerKm: 164980,
      sawmillReceiver: 'C. Pathirana (Depot Lead)',
      onTime: true,
      status: 'RECONCILED_MATCHED',
      checkpoints: makeCheckpoints(
        'Yala Buffer Sec C',
        'Hambantota Checkpost',
        'Matara Weighbridge',
        'West Depot',
        4,
        t10Depart,
      ),
      logs: t10Logs,
      reconciliation: {
        submittedAt: isoAt(-3, 12, 10),
        submittedBy: 'Nuwan (Transport Coordinator)',
        status: 'MATCHED',
        missingLogIds: [],
        loadedCount: t10Metrics.loadedCount,
        receivedCount: t10Metrics.receivedCount,
        loadedVolumeM3: t10Metrics.loadedVolumeM3,
        receivedVolumeM3: t10Metrics.receivedVolumeM3,
        varianceCount: 0,
        varianceVolumeM3: 0,
      },
    },
  ];
}

function getMockTrips(): TransportTrip[] {
  return readMock<TransportTrip[]>(MOCK_KEY, seedTrips);
}

function saveMockTrips(trips: TransportTrip[]): void {
  writeMock(MOCK_KEY, trips);
}

export async function listTrips(): Promise<TransportTrip[]> {
  if (!USE_MOCK_API) {
    return api.list<TransportTrip>(ENDPOINT);
  }
  await mockDelay(180);
  return getMockTrips();
}

export async function logCheckpointPass(input: LogCheckpointInput): Promise<TransportTrip> {
  if (!USE_MOCK_API) {
    return api.post<TransportTrip>(`${ENDPOINT}/${input.tripId}/checkpoints/${input.checkpointId}/pass`, input);
  }
  await mockDelay(220);
  const trips = getMockTrips();
  const idx = trips.findIndex((t) => t.id === input.tripId);
  if (idx < 0) throw new MockApiError('TRIP_NOT_FOUND', 404);

  const trip = trips[idx];
  const now = new Date().toISOString();
  let activatedNext = false;

  const updatedCheckpoints = trip.checkpoints.map((cp) => {
    if (cp.id === input.checkpointId) {
      activatedNext = true;
      return {
        ...cp,
        status: 'PASSED' as const,
        passedAt: now,
        officerName: input.officerName.trim(),
        gpsCoords: input.gpsCoords?.trim() || cp.gpsCoords || 'Verified at gate',
        note: input.note?.trim() || 'Checkpoint cleared',
      };
    }
    if (activatedNext && cp.status === 'PENDING') {
      activatedNext = false;
      return { ...cp, status: 'ACTIVE' as const };
    }
    return cp;
  });

  const updated: TransportTrip = {
    ...trip,
    checkpoints: updatedCheckpoints,
  };
  trips[idx] = updated;
  saveMockTrips(trips);
  return updated;
}

export async function confirmTripArrival(input: ConfirmArrivalInput): Promise<TransportTrip> {
  if (!USE_MOCK_API) {
    return api.post<TransportTrip>(`${ENDPOINT}/${input.tripId}/arrive`, input);
  }
  await mockDelay(240);
  const trips = getMockTrips();
  const idx = trips.findIndex((t) => t.id === input.tripId);
  if (idx < 0) throw new MockApiError('TRIP_NOT_FOUND', 404);

  const trip = trips[idx];
  const now = new Date().toISOString();
  const odometer = input.odometerKm?.trim() ? Number(input.odometerKm.trim()) : trip.odometerKm;

  const updatedCheckpoints = trip.checkpoints.map((cp) =>
    cp.status === 'PASSED'
      ? cp
      : {
          ...cp,
          status: 'PASSED' as const,
          passedAt: now,
          officerName: input.sawmillReceiver.trim(),
          note:
            cp.kind === 'DESTINATION'
              ? input.arrivalNote?.trim() || 'Sawmill arrival confirmed'
              : cp.note || 'Cleared prior to arrival',
        },
  );

  // Unlock reconciliation: pre-mark all logs as scanned if none were scanned yet so user can verify/toggle missing logs live,
  // or keep existing scan flags if partially scanned.
  const anyScanned = trip.logs.some((l) => l.received);
  const updatedLogs = anyScanned
    ? trip.logs
    : trip.logs.map((l, i) => ({
        ...l,
        received: true,
        scannedAt: new Date(Date.now() + i * 2_000).toISOString(),
        scannedBy: input.sawmillReceiver.trim(),
      }));

  const updated: TransportTrip = {
    ...trip,
    status: 'ARRIVED_PENDING',
    arrivedAt: now,
    odometerKm: odometer,
    arrivalNote: input.arrivalNote?.trim() || trip.arrivalNote,
    sawmillReceiver: input.sawmillReceiver.trim(),
    onTime: new Date(now).getTime() <= new Date(trip.etaAt).getTime(),
    checkpoints: updatedCheckpoints,
    logs: updatedLogs,
  };

  trips[idx] = updated;
  saveMockTrips(trips);
  return updated;
}

export async function toggleLogScan(
  tripId: string,
  logId: string,
  received?: boolean,
  scannerName = 'Yard Scanner',
): Promise<TransportTrip> {
  if (!USE_MOCK_API) {
    return api.patch<TransportTrip>(`${ENDPOINT}/${tripId}/logs/${logId}`, { received });
  }
  await mockDelay(100);
  const trips = getMockTrips();
  const idx = trips.findIndex((t) => t.id === tripId);
  if (idx < 0) throw new MockApiError('TRIP_NOT_FOUND', 404);

  const trip = trips[idx];
  const now = new Date().toISOString();
  const updatedLogs = trip.logs.map((log) => {
    if (log.logId !== logId) return log;
    const nextReceived = received !== undefined ? received : !log.received;
    return {
      ...log,
      received: nextReceived,
      scannedAt: nextReceived ? now : undefined,
      scannedBy: nextReceived ? scannerName : undefined,
    };
  });

  const updated: TransportTrip = { ...trip, logs: updatedLogs };
  trips[idx] = updated;
  saveMockTrips(trips);
  return updated;
}

export async function submitReconciliation(input: SubmitReconciliationInput): Promise<TransportTrip> {
  if (!USE_MOCK_API) {
    return api.post<TransportTrip>(`${ENDPOINT}/${input.tripId}/reconcile`, input);
  }
  await mockDelay(260);
  const trips = getMockTrips();
  const idx = trips.findIndex((t) => t.id === input.tripId);
  if (idx < 0) throw new MockApiError('TRIP_NOT_FOUND', 404);

  const trip = trips[idx];
  const metrics = computeTripMetrics(trip.logs);
  const evaluation = evaluateBr11Tolerance(trip.logs, undefined, trip.volumeTolerancePct);
  const now = new Date().toISOString();

  const nextStatus = evaluation.withinTolerance ? 'RECONCILED_MATCHED' : 'DISCREPANCY_FLAGGED';
  const updated: TransportTrip = {
    ...trip,
    status: nextStatus,
    reconciliation: {
      submittedAt: now,
      submittedBy: input.submittedBy,
      status: evaluation.withinTolerance ? 'MATCHED' : 'FLAGGED',
      investigationCategory: evaluation.withinTolerance ? undefined : input.investigationCategory,
      investigationNote: input.investigationNote?.trim() || undefined,
      missingLogIds: evaluation.missingLogIds,
      loadedCount: metrics.loadedCount,
      receivedCount: metrics.receivedCount,
      loadedVolumeM3: metrics.loadedVolumeM3,
      receivedVolumeM3: metrics.receivedVolumeM3,
      varianceCount: metrics.missingCount,
      varianceVolumeM3: metrics.varianceVolumeM3,
    },
  };

  trips[idx] = updated;
  saveMockTrips(trips);
  return updated;
}
