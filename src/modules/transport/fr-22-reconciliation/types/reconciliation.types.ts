import type { RuleResult } from '@/business-rules/rule-result';

export type TripStatus = 'IN_TRANSIT' | 'ARRIVED_PENDING' | 'DISCREPANCY_FLAGGED' | 'RECONCILED_MATCHED';

export type CheckpointStatus = 'PASSED' | 'ACTIVE' | 'PENDING';

export type CheckpointKind = 'ORIGIN' | 'CHECKPOINT_1' | 'CHECKPOINT_2' | 'DESTINATION';

export interface TripCheckpoint {
  id: string;
  stepNumber: number;
  kind: CheckpointKind;
  name: string;
  location: string;
  status: CheckpointStatus;
  passedAt?: string;
  officerName?: string;
  gpsCoords?: string;
  note?: string;
}

export type BarkBasis = 'UNDER_BARK' | 'OVER_BARK';

export interface TripLogItem {
  logId: string;
  species: string;
  volumeM3: number;
  barkBasis: BarkBasis;
  loadedAt: string;
  received: boolean;
  scannedAt?: string;
  scannedBy?: string;
}

export type DiscrepancyCategory = 'MISSING_IN_TRANSIT' | 'QR_DAMAGED' | 'VOLUME_MISMATCH' | 'OTHER';

export interface ReconciliationRecord {
  submittedAt: string;
  submittedBy: string;
  status: 'FLAGGED' | 'MATCHED';
  investigationCategory?: DiscrepancyCategory;
  investigationNote?: string;
  missingLogIds: string[];
  loadedCount: number;
  receivedCount: number;
  loadedVolumeM3: number;
  receivedVolumeM3: number;
  varianceCount: number;
  varianceVolumeM3: number;
}

export interface TransportTrip {
  id: string;
  tripCode: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  permitRef: string;
  originSite: string;
  destinationMill: string;
  routeLabel: string;
  departedAt: string;
  etaAt: string;
  arrivedAt?: string;
  odometerKm?: number;
  arrivalNote?: string;
  sawmillReceiver?: string;
  onTime: boolean;
  status: TripStatus;
  checkpoints: TripCheckpoint[];
  logs: TripLogItem[];
  reconciliation?: ReconciliationRecord;
  /** BR-11 volume tolerance (%) the server reconciles with (admin setting). Absent in mock mode: the default is used. */
  volumeTolerancePct?: number;
}

export type StatusFilterTab = 'ALL' | TripStatus;

export type DateRangeFilter = 'TODAY' | 'LAST_7_DAYS' | 'ALL';

export interface TripFilters {
  search: string;
  statusTab: StatusFilterTab;
  route: string;
  dateRange: DateRangeFilter;
}

export interface LogCheckpointInput {
  tripId: string;
  checkpointId: string;
  officerName: string;
  gpsCoords?: string;
  note?: string;
}

export interface ConfirmArrivalInput {
  tripId: string;
  sawmillReceiver: string;
  odometerKm?: string;
  arrivalNote?: string;
}

export interface SubmitReconciliationInput {
  tripId: string;
  submittedBy: string;
  investigationCategory?: DiscrepancyCategory;
  investigationNote?: string;
}

export interface TripMetrics {
  loadedCount: number;
  receivedCount: number;
  missingCount: number;
  loadedVolumeM3: number;
  receivedVolumeM3: number;
  varianceVolumeM3: number;
  missingLogs: TripLogItem[];
  matchedLogs: TripLogItem[];
}

export interface Br11Evaluation {
  withinTolerance: boolean;
  missingCount: number;
  varianceVolumeM3: number;
  varianceVolumePct: number;
  missingLogIds: string[];
  maxMissingLogs: number;
  maxVolumeVariancePct: number;
  ruleResult: RuleResult;
}

export interface ReconciliationKpis {
  totalTrips: number;
  activeInTransit: number;
  arrivedToday: number;
  discrepancyAlerts: number;
  matchedReconciliations: number;
  onTimeRatePct: number;
}
