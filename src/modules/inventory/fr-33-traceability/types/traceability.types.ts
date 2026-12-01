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
  custodySteps: ChainOfCustodyStep[];
  events: TraceLifecycleEvent[];
}
