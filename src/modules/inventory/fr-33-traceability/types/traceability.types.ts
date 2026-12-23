export type TraceableEntityType = 'LOG' | 'BATCH' | 'FINISHED' | 'PERMIT';

export type CustodyStepStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';

export interface ChainOfCustodyStep {
  id: string;
  stepKey: 'permit' | 'survey' | 'felling' | 'transport' | 'sawmill' | 'inventory';
  referenceCode: string;
  date: string;
  summary: string;
  status: CustodyStepStatus;
}

export interface TraceLifecycleEvent {
  id: string;
  stage: string;
  /** i18n key for the stage (backend data); when set the page shows t(stageKey) instead of stage. */
  stageKey?: string;
  timestamp: string;
  location: string;
  actor: string;
  referenceId: string;
  volumeDetails: string;
  complianceStatus: 'VERIFIED' | 'PENDING_CHECK';
}

export interface TimberTraceRecord {
  id: string;
  queryCode: string;
  qrTag: string;
  entityType: TraceableEntityType;
  species: string;
  scientificName: string;
  grade: string;
  currentStatus: string;
  currentLocation: string;
  treeId: string;
  siteLot: string;
  gpsCoordinates: string;
  girthAndHeight: string;
  surveyDate: string;
  fellingPermitId: string;
  transportPermitId: string;
  approvingOfficer: string;
  treePhotoUrl?: string;
  custodySteps: ChainOfCustodyStep[];
  events: TraceLifecycleEvent[];
  /** BR-03: false when the chain back to the felled tree and its permit is broken. Missing = compliant (mock data). */
  br03Compliant?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Backend contract: GET /api/v1/inventory/traceability/search?q= (timber-backend FR-33)
// ---------------------------------------------------------------------------------------------

/** One log's chain of custody, permit to invoice. A stage not reached yet is missing (null). */
export interface ApiCustodyChain {
  /** BR-03: false when the log has no felled tree or the felled tree has no felling permit. */
  br03Compliant: boolean;
  permit?: {
    id?: number;
    permitNo?: string;
    status?: string;
    validFrom?: string;
    validUntil?: string;
    issuingOfficer?: string;
  } | null;
  tree?: {
    id: number;
    treeNo?: string;
    lotNo?: string;
    siteCode?: string;
    siteName?: string;
    speciesName?: string;
    scientificName?: string;
    girthCm?: number;
    heightM?: number;
    latitude?: number;
    longitude?: number;
    surveyedOn?: string;
    photoUrl?: string | null;
  } | null;
  felledTree?: { id?: number; workOrderNo?: string; felledOn?: string; totalVolumeM3?: number; status?: string } | null;
  log: {
    id: number;
    logNo: string;
    qrCode?: string;
    grade?: string;
    lengthM?: number;
    volumeM3?: number;
    status?: string;
  };
  trip?: {
    id: number;
    tripNo?: string;
    vehicleRegNo?: string;
    driverName?: string;
    departedAt?: string;
    arrivedAt?: string;
    status?: string;
    transportPermitNo?: string;
  } | null;
  receipt?: {
    id: number;
    receiptNo?: string;
    yardLocationName?: string;
    receivedAt?: string;
    totalM3?: number;
    status?: string;
  } | null;
  processingOrder?: {
    id: number;
    orderNo?: string;
    plannedDate?: string;
    targetOutputM3?: number;
    status?: string;
  } | null;
  outputBatch?: {
    id: number;
    outputNo?: string;
    batchNo?: string;
    producedOn?: string;
    totalM3?: number;
    status?: string;
  } | null;
  stockItem?: {
    id: number;
    itemCode?: string;
    batchNo?: string;
    grade?: string;
    onHandM3?: number;
    status?: string;
  } | null;
  dispatch?: { id: number; dispatchNo?: string; salesOrderNo?: string; dispatchDate?: string; status?: string } | null;
  invoice?: { id: number; invoiceNo?: string; issueDate?: string; total?: number; status?: string } | null;
}

export interface ApiTraceSearchResponse {
  query: string;
  matchCount: number;
  results: ApiCustodyChain[];
}