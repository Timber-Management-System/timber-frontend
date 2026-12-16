export type PermitScope = 'PER_TRIP' | 'PER_CONSIGNMENT';

export type TransportPermitStatus = 'DRAFT' | 'PENDING' | 'ACTIVE' | 'IN_TRANSIT' | 'EXPIRED' | 'REJECTED';

export type TransportPermitDecision = 'ACTIVE' | 'REJECTED';

export interface PermitAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  reason?: string;
}

export interface ParentFellingPermitOption {
  value: string;
  label: string;
  siteName: string;
  species: string;
  totalQuotaM3: number;
  remainingQuotaM3: number;
}

export interface TraceableQrLog {
  logId: string;
  parentPermitId: string;
  species: string;
  lengthM: number;
  diameterCm: number;
  volumeM3: number;
}

export interface TransportPermit {
  id: string;
  permitId: string;
  scope: PermitScope;
  tripOrConsignmentRef: string;
  deliveryNoteRef: string;
  parentFellingPermit: string;
  vehicleAndRoute: string;
  driverName?: string;
  volumeM3: number;
  qrLogCount: number;
  selectedLogIds?: string[];
  /** The QR-tagged logs the permit covers (from the server; the mock reads them from its sample logs). */
  logs?: TraceableQrLog[];
  traceableLogsSummary: string;
  scheduledTripsCount?: number;
  completedTripsCount?: number;
  documentName?: string;
  issuedDate: string;
  expiryDate: string;
  expiresInHours?: number;
  status: TransportPermitStatus;
  decisionReason?: string;
  auditTrail: PermitAuditEntry[];
  updatedAt: string;
}

/** Choices for the record dialog: ACTIVE felling permits, and the QR-tagged logs still at the site. */
export interface TransportFormOptions {
  parentPermits: ParentFellingPermitOption[];
  logs: TraceableQrLog[];
}

export interface TransportPermitInput {
  permitId: string;
  scope: PermitScope;
  tripOrConsignmentRef: string;
  deliveryNoteRef: string;
  parentFellingPermit: string;
  vehicleAndRoute: string;
  driverName?: string;
  volumeM3: number;
  selectedLogIds?: string[];
  scheduledTripsCount?: number;
  expiryDate: string;
  documentName?: string;
  issueImmediately?: boolean;
}

export interface TransportPermitFormValues {
  permitId: string;
  scope: PermitScope;
  tripOrConsignmentRef: string;
  deliveryNoteRef: string;
  parentFellingPermit: string;
  vehicleAndRoute: string;
  driverName: string;
  volumeM3: string;
  selectedLogIds: string[];
  scheduledTripsCount: string;
  expiryDate: string;
  documentName: string;
  issueImmediately: boolean;
}
