/**
 * FR-43 Export Sales - pure helpers for BR-12 document verification,
 * targeted revision checklists, scoped editing, and safe file preview classification.
 */
import type {
  ExportDocType,
  ExportDocVerificationStatus,
  ExportDocument,
  ExportSaleItem,
  RevisionEditableField,
} from '../types/export-sales.types';

/** Accepted file extensions for export document uploads (PDF, images, and Office docs). */
/** The server keeps PDF and images only (core file storage), so the page offers the same. */
export const ALLOWED_DOCUMENT_ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp';
export const ALLOWED_DOCUMENT_EXT = /\.(pdf|jpe?g|png|webp)$/i;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB (D-10)

export type FilePreviewKind = 'pdf' | 'image' | 'download';

export interface RevisionFieldOption {
  field: RevisionEditableField;
  labelKey: string;
  group: 'order' | 'buyer' | 'valuation';
}

/** Ordered list of order/shipment fields selectable in RevisionRequestDialog. */
export const REVISION_FIELD_OPTIONS: RevisionFieldOption[] = [
  { field: 'orderDate', labelKey: 'exportSales.field.orderDate', group: 'order' },
  { field: 'etd', labelKey: 'exportSales.field.etd', group: 'order' },
  { field: 'container', labelKey: 'exportSales.field.container', group: 'order' },
  { field: 'customerName', labelKey: 'exportSales.field.customerName', group: 'buyer' },
  { field: 'destinationCountry', labelKey: 'exportSales.field.destinationCountry', group: 'buyer' },
  { field: 'incoterm', labelKey: 'exportSales.field.incoterm', group: 'buyer' },
  { field: 'speciesGrade', labelKey: 'exportSales.field.speciesGrade', group: 'valuation' },
  { field: 'currency', labelKey: 'exportSales.field.currency', group: 'valuation' },
  { field: 'volumeM3', labelKey: 'exportSales.field.volumeM3', group: 'valuation' },
  { field: 'totalValue', labelKey: 'exportSales.field.contractValue', group: 'valuation' },
  { field: 'note', labelKey: 'exportSales.field.note', group: 'valuation' },
];

export function getDocVerificationStatus(doc: ExportDocument): ExportDocVerificationStatus {
  return doc.verificationStatus ?? 'UNVERIFIED';
}

/** Mandatory BR-12 docs that have not been uploaded yet. */
export function getMissingMandatoryDocs(documents: ExportDocument[]): ExportDocument[] {
  return documents.filter((doc) => doc.requiredBeforeDispatch && doc.status !== 'READY');
}

/** Documents explicitly flagged as defective/invalid by the verifying authority. */
export function getDefectiveDocuments(documents: ExportDocument[]): ExportDocument[] {
  return documents.filter((doc) => getDocVerificationStatus(doc) === 'DEFECTIVE');
}

/** Mandatory BR-12 docs that are uploaded (READY) but not yet verified by the approver. */
export function getUnverifiedMandatoryDocs(documents: ExportDocument[]): ExportDocument[] {
  return documents.filter(
    (doc) => doc.requiredBeforeDispatch && doc.status === 'READY' && getDocVerificationStatus(doc) !== 'VERIFIED',
  );
}

/**
 * True only when the order is in PENDING_DOCS, every mandatory BR-12 document is uploaded AND VERIFIED,
 * and no document (mandatory or optional) is currently marked DEFECTIVE.
 */
export function isReadyForDispatchRelease(item: ExportSaleItem): boolean {
  if (item.orderStatus !== 'PENDING_DOCS') return false;
  return (
    getMissingMandatoryDocs(item.documents).length === 0 &&
    getUnverifiedMandatoryDocs(item.documents).length === 0 &&
    getDefectiveDocuments(item.documents).length === 0
  );
}

export function isInRevision(item: ExportSaleItem): boolean {
  return item.orderStatus === 'REVISION_REQUIRED';
}

/** Whether Sales can open the Edit Order form for this order. */
export function canEditOrderDetails(item: ExportSaleItem): boolean {
  if (item.orderStatus === 'DRAFT' || item.orderStatus === 'PENDING_DOCS') return true;
  if (item.orderStatus === 'REVISION_REQUIRED') {
    return Boolean(item.revisionRequest && item.revisionRequest.allowedFields.length > 0);
  }
  return false;
}

/** Whether a specific order/shipment field is editable in ExportSaleFormDialog. */
export function canEditOrderField(item: ExportSaleItem | undefined, field: RevisionEditableField): boolean {
  if (!item) return true;
  if (item.orderStatus === 'DRAFT' || item.orderStatus === 'PENDING_DOCS') return true;
  if (item.orderStatus === 'REVISION_REQUIRED') {
    return Boolean(item.revisionRequest?.allowedFields.includes(field));
  }
  return false;
}

/** Whether Sales can upload, replace, or remove a specific export document row. */
export function canEditDocument(item: ExportSaleItem, docType: ExportDocType): boolean {
  if (item.orderStatus === 'DRAFT' || item.orderStatus === 'PENDING_DOCS') return true;
  if (item.orderStatus === 'REVISION_REQUIRED') {
    return Boolean(item.revisionRequest?.allowedDocTypes.includes(docType));
  }
  return false;
}

/**
 * While in REVISION_REQUIRED, returns flagged documents that still need to be uploaded
 * or replaced (still MISSING/PENDING or still DEFECTIVE) before Sales can resubmit.
 */
export function getPendingRevisionDocs(item: ExportSaleItem): ExportDocument[] {
  if (item.orderStatus !== 'REVISION_REQUIRED' || !item.revisionRequest) return [];
  const allowed = new Set(item.revisionRequest.allowedDocTypes);
  return item.documents.filter(
    (doc) => allowed.has(doc.type) && (doc.status !== 'READY' || getDocVerificationStatus(doc) === 'DEFECTIVE'),
  );
}

/** Classifies a file for safe browser preview without external viewer libraries. */
export function classifyFilePreview(fileName?: string, mimeType?: string): FilePreviewKind {
  const lowerMime = (mimeType ?? '').toLowerCase();
  const lowerName = (fileName ?? '').toLowerCase();
  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) return 'pdf';
  if (lowerMime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(lowerName)) return 'image';
  return 'download';
}

/** Human-friendly label key for an editable revision field. */
export function revisionFieldLabelKey(field: RevisionEditableField): string {
  return REVISION_FIELD_OPTIONS.find((opt) => opt.field === field)?.labelKey ?? `exportSales.field.${field}`;
}