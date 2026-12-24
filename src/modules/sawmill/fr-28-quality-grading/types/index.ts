/**
 * FR-28 Quality grading & inspection – TypeScript types.
 *
 * Frontend-only: these describe the mock data and client state used by this module. They are NOT
 * confirmed backend DTOs (docs/api/ has no FR-28 contract yet), so field names may change once the
 * backend contract exists.
 */

/** Grade chosen manually by the inspector. `NOT_GRADED` = no grade assigned yet. */
export type QualityGrade = 'A' | 'B' | 'C' | 'REJECTED' | 'NOT_GRADED';

/** Grade the inspector can actively select in the wizard. */
export type SelectableGrade = Exclude<QualityGrade, 'NOT_GRADED'>;

/** `DRAFT` = saved from the wizard but not submitted (session state only). */
export type InspectionStatus = 'PENDING' | 'PASSED' | 'REJECTED' | 'DRAFT';

export type AssessmentCriterion =
  | 'CRACKS'
  | 'KNOTS'
  | 'INSECT_DAMAGE'
  | 'ROT_OR_DECAY'
  | 'SURFACE_DEFECTS'
  | 'DIMENSIONAL_ACCURACY'
  | 'OVERALL_CONDITION';

export type AssessmentResult = 'PASS' | 'MINOR_DEFECT' | 'MAJOR_DEFECT' | 'NOT_APPLICABLE';

/** One result per checklist criterion. */
export type QualityAssessment = Record<AssessmentCriterion, AssessmentResult>;

export type DefectType =
  'NONE' | 'CRACKS' | 'KNOTS' | 'INSECT_DAMAGE' | 'ROT_OR_DECAY' | 'SURFACE_DEFECTS' | 'DIMENSIONAL' | 'OTHER';

export type DefectSeverity = 'NONE' | 'MINOR' | 'MAJOR';

/** Section 01 – Inspection Information. */
export interface InspectionInformation {
  inspectionId: string;
  /** ISO date (yyyy-mm-dd). */
  inspectionDate: string;
  /** Empty string = unassigned. */
  inspector: string;
  productionOrderId: string;
  productionBatchId: string;
}

/** Section 02 – Timber Information. */
export interface TimberInformation {
  timberBatchId: string;
  species: string;
  timberType: string;
  dimensions: string;
  quantity: number;
  /** Volume in m³. */
  volume: number;
  storageLocation: string;
}

/** Section 05 – Defect Information. */
export interface DefectInformation {
  defectType: DefectType;
  severity: DefectSeverity;
  affectedQuantity: number;
  /** Affected volume in m³. */
  affectedVolume: number;
  defectDescription: string;
  remarks: string;
}

/** Section 06 – a photograph kept in browser memory only (never uploaded). */
export interface InspectionEvidence {
  id: string;
  name: string;
  /** Size in bytes. */
  size: number;
  mimeType: string;
  /** Object URL created with URL.createObjectURL – temporary, browser-only. */
  previewUrl: string;
}

/** Display-only traceability links shown in the details drawer. */
export interface TimberTraceability {
  originalTreeId: string;
  permitId: string;
  logId: string;
  /** Empty string = not assigned. */
  productionOrderId: string;
}

/** Display-only stock figures (m³) shown in the details drawer. No stock logic lives in FR-28. */
export interface StockInformation {
  received: number;
  processed: number;
  reserved: number;
  dispatched: number;
  /** Volume isolated from sales after a rejected inspection. */
  isolated: number;
}

export interface InspectionMovement {
  id: string;
  description: string;
  /** ISO date-time (yyyy-mm-ddThh:mm:ss, local). */
  occurredAt: string;
  user: string;
}

/** A complete inspection record (submitted, pending or draft). */
export interface InspectionRecord {
  /** Inspection ID, e.g. QI-2025-0186. Unique. */
  id: string;
  status: InspectionStatus;
  grade: QualityGrade;
  information: InspectionInformation;
  timber: TimberInformation;
  /** Checklist results, or null while the record has not been assessed. */
  assessment: QualityAssessment | null;
  defects: DefectInformation;
  evidence: InspectionEvidence[];
  /** e.g. 'Processed timber' or 'Raw log'. */
  stockType: string;
  traceability: TimberTraceability;
  stock: StockInformation;
  movements: InspectionMovement[];
  /** ISO date-time of the last change. */
  updatedAt: string;
}

/** Wizard form state. Numeric inputs stay strings while the user types. */
export interface InspectionFormData {
  inspectionId: string;
  inspectionDate: string;
  inspector: string;
  productionOrderId: string;
  productionBatchId: string;
  timberBatchId: string;
  species: string;
  timberType: string;
  dimensions: string;
  quantity: string;
  volume: string;
  storageLocation: string;
  /** null until the inspector actively selects a grade. */
  grade: SelectableGrade | null;
  assessment: QualityAssessment;
  defectType: DefectType;
  severity: DefectSeverity;
  affectedQuantity: string;
  affectedVolume: string;
  defectDescription: string;
  remarks: string;
  evidence: InspectionEvidence[];
}

export type WizardStep = 1 | 2 | 3;

/** What the wizard is doing: new inspection, completing a pending one, resuming a draft or editing a record. */
export type WizardMode = 'new' | 'inspect' | 'draft' | 'edit';

/** Field key → validation message code. Resolved to text by `getValidationMessage`. */
export type FormErrors = Partial<Record<keyof InspectionFormData | 'evidence', string>>;

export interface InspectionFilters {
  search: string;
  species: string;
  grade: QualityGrade | 'ALL';
  status: InspectionStatus | 'ALL';
  /** ISO date or empty string for "any date". */
  date: string;
}

export interface InspectionStats {
  pending: number;
  dueToday: number;
  inspectedToday: number;
  /** m³ assessed today. */
  assessedVolume: number;
  passed: number;
  /** Pass rate today, 0–100. */
  passRate: number;
  rejected: number;
  /** m³ isolated from sales. */
  isolatedVolume: number;
}

/** A production batch waiting for inspection – master data used to pre-fill the wizard. */
export interface ProductionBatchOption {
  productionBatchId: string;
  productionOrderId: string;
  timberBatchId: string;
  species: string;
  timberType: string;
  dimensions: string;
  quantity: number;
  volume: number;
  storageLocation: string;
}

export interface PaginationState {
  page: number;
  pageSize: number;
}

/** Options for the wizard's select boxes (mock master data until the backend provides it). */
export interface InspectionMasterData {
  inspectors: readonly string[];
  species: readonly string[];
  timberTypes: readonly string[];
  storageLocations: readonly string[];
  batches: ProductionBatchOption[];
  /** The date and inspector a new inspection starts with. */
  today: string;
  currentInspector: string;
}
