/**
 * FR-43 Export Sales - TypeScript types aligned with S-08.12 wireframe.
 *
 * TODO: confirm exact field names with the backend team when the API contract
 * is published in docs/api/.
 */

export type ExportOrderStatus = 'DRAFT' | 'PENDING_DOCS' | 'DOCS_READY' | 'DISPATCHED' | 'DELIVERED' | 'CANCELLED';

/** Aggregate document readiness for table badges and BR-12 checks. */
export type DocumentStatus = 'MISSING' | 'PENDING' | 'APPROVED';

/** Per-document status shown in the S-08.12 Export documents table. */
export type ExportDocStatus = 'MISSING' | 'PENDING' | 'READY';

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
  status: ExportDocStatus;
  /** BR-12: blocks Release for dispatch while status !== 'READY'. */
  requiredBeforeDispatch: boolean;
  /** True for documents issued after vessel loading (e.g., Bill of lading). */
  afterLoading?: boolean;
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
  /** S-08.12 export document checklist. */
  documents: ExportDocument[];
  /** Audit note saved when releasing for dispatch or cancelling/rejecting. */
  decisionReason?: string;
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
}
