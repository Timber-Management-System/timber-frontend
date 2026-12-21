/**
 * FR-43 Export Sales - TypeScript types aligned with S-08.12 wireframe.
 *
 * TODO: confirm exact field names with the backend team when the API contract
 * is published in docs/api/.
 */

/** Aggregate document readiness for table badges and BR-12 checks. */
export type DocumentStatus = 'MISSING' | 'PENDING' | 'APPROVED';

/** Per-document status shown in the S-08.12 Export documents table. */
export type ExportDocStatus = 'MISSING' | 'PENDING' | 'READY';

export type ExportOrderStatus =
  'DRAFT' | 'PENDING_DOCS' | 'REVISION_REQUIRED' | 'DOCS_READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';

/** Approver checklist verification state for each uploaded export document. */
export type ExportDocVerificationStatus = 'UNVERIFIED' | 'VERIFIED' | 'DEFECTIVE';

export type ExportDocType =
  | 'EXPORT_PERMIT'
  | 'COMMERCIAL_INVOICE'
  | 'PACKING_LIST'
  | 'PHYTOSANITARY'
  | 'CERTIFICATE_OF_ORIGIN'
  | 'BILL_OF_LADING';

export type ExportCurrency = 'USD' | 'EUR' | 'GBP' | 'AUD' | 'LKR';

export type ExportSaleDecision = 'APPROVED' | 'REJECTED';

export interface ExportDocument {
  type: ExportDocType;
  number?: string;
  issuedBy: string;
  fileName?: string;
  /** MIME type of the uploaded file (e.g. application/pdf, image/png). */
  mimeType?: string;
  /** Preview/download URL (object URL in mock mode). */
  fileUrl?: string;
  /** The backend keeps the file: read it with fetchExportDocumentFile (the preview does). */
  fileStored?: boolean;
  status: ExportDocStatus;
  /** Approver verification state; mandatory BR-12 docs must be VERIFIED before dispatch release. */
  verificationStatus?: ExportDocVerificationStatus;
  /** Required defect reason when marked DEFECTIVE by the verifying authority. */
  defectNote?: string;
  /** ISO timestamp of the latest verification update. */
  verifiedAt?: string;
  /** BR-12: blocks Release for dispatch until uploaded and VERIFIED. */
  requiredBeforeDispatch: boolean;
  /** True for documents issued after vessel loading (e.g., Bill of lading). */
  afterLoading?: boolean;
}

/** Order/shipment fields that can be unlocked selectively during a targeted revision. */
export type RevisionEditableField = keyof ExportSaleFormValues;

/** Targeted revision checklist issued by the verifying/dispatch authority. */
export interface ExportSaleRevisionRequest {
  /** Required overall revision note explaining the requested corrections. */
  note: string;
  /** Specific documents Sales is permitted/required to re-upload or replace. */
  allowedDocTypes: ExportDocType[];
  /** Specific order/shipment fields Sales is permitted to edit. */
  allowedFields: RevisionEditableField[];
  /** Per-document defect notes captured for flagged documents. */
  docDefectNotes?: Partial<Record<ExportDocType, string>>;
  /** ISO timestamp when the revision request was sent. */
  requestedAt: string;
}

/** One export sale order shown in the list and S-08.12 details popup. */
export interface ExportSaleItem {
  id: string;
  /** Human-readable export reference shown in mono font, e.g. EXP-007. */
  reference: string;
  /** Linked sales order reference, e.g. SO-EXP-007. */
  salesOrderRef: string;
  customerName: string;
  destinationCountry: string;
  /** Incoterm and port, e.g. FOB Colombo. */
  incoterm: string;
  currency: ExportCurrency;
  /** Species and timber grade, e.g. Teak A. */
  speciesGrade: string;
  /** Container allocation, e.g. 1 × 20 ft. */
  container: string;
  /** Volume of timber in m³ (may be empty while saved as a draft). */
  volumeM3?: number;
  /** Total contract value in the selected currency (may be empty in draft). */
  totalValue?: number;
  orderDate: string; // YYYY-MM-DD
  /** Estimated Time of Departure (YYYY-MM-DD). */
  etd?: string;
  dispatchDate: string | null; // YYYY-MM-DD or null if not yet dispatched
  note?: string;
  orderStatus: ExportOrderStatus;
  /** BR-12: export sales need valid export documents before dispatch. */
  documentStatus: DocumentStatus;
  /** Active targeted revision checklist while orderStatus === 'REVISION_REQUIRED'. */
  revisionRequest?: ExportSaleRevisionRequest;
/** Snapshot of the last completed revision shown to Management after Sales resubmits. */
  lastRevisionSummary?: ExportSaleRevisionSummary;
  /** S-08.12 export document checklist. */
  documents: ExportDocument[];
  /** Audit note saved when releasing for dispatch or cancelling/rejecting. */
  decisionReason?: string;
  /** Optional handover/vehicle/seal note recorded by Transport on physical dispatch. */
  dispatchNote?: string;
  updatedAt: string; // ISO timestamp
}

/** Raw string values held by ExportSaleFormDialog inputs. */
export interface ExportSaleFormValues {
  orderDate: string;
  etd: string;
  customerName: string;
  destinationCountry: string;
  incoterm: string;
  container: string;
  speciesGrade: string;
  currency: ExportCurrency;
  volumeM3: string;
  totalValue: string;
  note: string;
}

/** Payload sent when creating or updating an export sale order. */
export interface ExportSaleInput {
  orderDate: string;
  etd?: string;
  customerName: string;
  destinationCountry: string;
  incoterm: string;
  container: string;
  speciesGrade: string;
  currency: ExportCurrency;
  volumeM3?: number;
  totalValue?: number;
  note?: string;
}

export interface ExportDocumentUploadInput {
  number: string;
  fileName: string;
  mimeType?: string;
  fileUrl?: string;
}

export interface ExportDocumentVerificationInput {
  status: ExportDocVerificationStatus;
  defectNote?: string;
}

export interface ExportSaleRevisionRequestInput {
  note: string;
  allowedDocTypes: ExportDocType[];
  allowedFields: RevisionEditableField[];
  docDefectNotes?: Partial<Record<ExportDocType, string>>;
}

export interface ExportSaleRevisionSummary {
  note: string;
  allowedDocTypes: ExportDocType[];
  allowedFields: RevisionEditableField[];
  resubmittedAt: string; // ISO timestamp
}

export interface ExportSaleDispatchInput {
  dispatchDate: string; // YYYY-MM-DD
  note?: string;
}
