/**
 * FR-43 Export Sales - backend calls and mock-store persistence.
 *
 * Uses mock data kept in the browser (src/shared/lib/mock-store.ts) while
 * NEXT_PUBLIC_USE_MOCK_API=true so create / edit / upload / release survive reloads.
 * Backend (FR-43): /sales/export-sales answers every call with the whole order and its document checklist.
 * Refusals carry a code: NOT_EDITABLE, FIELD_LOCKED, DOCUMENT_LOCKED, DOCUMENT_NOT_UPLOADED, NOT_VERIFIABLE,
 * REVISION_DOCS_PENDING, DEFECTIVE_DOCUMENTS, EXPORT_DOCS_INCOMPLETE (BR-12), SELF_APPROVAL_NOT_ALLOWED (BR-07),
 * ALREADY_DECIDED, NOT_DISPATCHABLE, DISPATCH_BEFORE_ORDER, INCOMPLETE. A browser-only (blob:) file link is not kept.
 *
 * No delete function on purpose (BR-09): records are adjusted or cancelled with a reason.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';
import { computeDocumentStatus, isCancellable, isDecidable, isDispatchable, isEditable } from '../components/status';
import type {
  ExportDocType,
  ExportDocument,
  ExportDocumentUploadInput,
  ExportDocumentVerificationInput,
  ExportSaleDecision,
  ExportSaleDispatchInput,
  ExportSaleInput,
  ExportSaleItem,
  ExportSaleRevisionRequestInput,
  RevisionEditableField,
} from '../types/export-sales.types';

import {
  canEditDocument,
  canEditOrderDetails,
  getPendingRevisionDocs,
  isReadyForDispatchRelease,
} from '../components/revision';

import {
  EXPORT_SALES_MOCK_KEY,
  buildDefaultDocuments,
  registerMockFileUrl,
  seedExportSales,
} from './export-sales.mock';

const ENDPOINT = '/sales/export-sales'; // SDD 10.10

/** `draft: true` = "Save as draft" (not submitted for document clearance yet). */
export interface SaveOptions {
  draft: boolean;
}

const readItems = () => readMock(EXPORT_SALES_MOCK_KEY, seedExportSales);

/** Applies only the fields explicitly unlocked by an active revision checklist. */
function applyAllowedRevisionFields(
  item: ExportSaleItem,
  input: ExportSaleInput,
  allowedFields: RevisionEditableField[],
): ExportSaleItem {
  const allowed = new Set<RevisionEditableField>(allowedFields);
  return {
    ...item,
    orderDate: allowed.has('orderDate') ? input.orderDate : item.orderDate,
    etd: allowed.has('etd') ? input.etd : item.etd,
    customerName: allowed.has('customerName') ? input.customerName : item.customerName,
    destinationCountry: allowed.has('destinationCountry') ? input.destinationCountry : item.destinationCountry,
    incoterm: allowed.has('incoterm') ? input.incoterm : item.incoterm,
    container: allowed.has('container') ? input.container : item.container,
    speciesGrade: allowed.has('speciesGrade') ? input.speciesGrade : item.speciesGrade,
    currency: allowed.has('currency') ? input.currency : item.currency,
    volumeM3: allowed.has('volumeM3') ? input.volumeM3 : item.volumeM3,
    totalValue: allowed.has('totalValue') ? input.totalValue : item.totalValue,
    note: allowed.has('note') ? input.note : item.note,
  };
}

export async function listExportSales(): Promise<ExportSaleItem[]> {
  if (!USE_MOCK_API) return api.list<ExportSaleItem>(ENDPOINT);
  await mockDelay();
  return readItems();
}

export async function createExportSale(input: ExportSaleInput, options: SaveOptions): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) return api.post<ExportSaleItem>(ENDPOINT, { ...input, draft: options.draft });
  await mockDelay();
  const items = readItems();
  const maxSeq = items.reduce((max, existing) => {
    const match = existing.reference.match(/(\d+)$/);
    const num = match ? Number(match[1]) : 0;
    return Number.isFinite(num) && num > max ? num : max;
  }, 0);
  const nextNum = String(maxSeq + 1).padStart(3, '0');
  const docs = buildDefaultDocuments(nextNum.padStart(4, '0'), 'NEW_ORDER');
  const item: ExportSaleItem = {
    ...input,
    id: String(Date.now()),
    reference: `EXP-${nextNum}`,
    salesOrderRef: `SO-EXP-${nextNum}`,
    orderStatus: options.draft ? 'DRAFT' : 'PENDING_DOCS',
    documentStatus: computeDocumentStatus(docs),
    dispatchDate: null,
    documents: docs,
    updatedAt: new Date().toISOString(),
  };
  writeMock(EXPORT_SALES_MOCK_KEY, [item, ...items]);
  return item;
}

/**
 * Saves edits.
 * - Submitting a draft (`draft: false`) moves it to PENDING_DOCS.
 * - Editing during REVISION_REQUIRED applies ONLY `revisionRequest.allowedFields` and stays in REVISION_REQUIRED
 *   until Sales explicitly resubmits via `resubmitExportSaleRevision`.
 */
export async function updateExportSale(
  id: string,
  input: ExportSaleInput,
  options: SaveOptions,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) return api.put<ExportSaleItem>(`${ENDPOINT}/${id}`, { ...input, draft: options.draft });
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!canEditOrderDetails(item) || (options.draft && item.orderStatus !== 'DRAFT')) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    if (item.orderStatus === 'REVISION_REQUIRED' && item.revisionRequest) {
      const scoped = applyAllowedRevisionFields(item, input, item.revisionRequest.allowedFields);
      return {
        ...scoped,
        orderStatus: 'REVISION_REQUIRED',
        documentStatus: computeDocumentStatus(scoped.documents),
      };
    }
    return {
      ...item,
      ...input,
      orderStatus: options.draft ? 'DRAFT' : 'PENDING_DOCS',
      documentStatus: computeDocumentStatus(item.documents),
    };
  });
}

/** Moves an editable order between DRAFT and PENDING_DOCS from the Details dialog. */
export async function transitionExportSaleStage(id: string, target: 'DRAFT' | 'PENDING_DOCS'): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/stage`, { orderStatus: target });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isEditable(item.orderStatus)) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    return {
      ...item,
      orderStatus: target,
      documentStatus: computeDocumentStatus(item.documents),
    };
  });
}

/** Attaches/updates one export document and resets its verification state to UNVERIFIED. */
/** With `file` the backend stores the file itself (multipart); the page's object URL is only for mock mode. */
export async function uploadExportDocument(
  id: string,
  docType: ExportDocType,
  payload: ExportDocumentUploadInput,
  file?: File,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    if (payload.fileUrl?.startsWith('blob:')) URL.revokeObjectURL(payload.fileUrl);
    if (!file) return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}`, payload);
    const form = new FormData();
    form.append('file', file);
    form.append('number', payload.number);
    return api.upload<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}/file`, form);
  }
  await mockDelay();
  registerMockFileUrl(payload.fileUrl);
  return changeMockItem(id, (item) => {
    if (!canEditDocument(item, docType)) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    const documents = item.documents.map((doc) =>
      doc.type === docType
        ? {
            ...doc,
            number: payload.number.trim() || doc.number,
            fileName: payload.fileName,
            mimeType: payload.mimeType,
            fileUrl: payload.fileUrl,
            status: 'READY' as const,
            verificationStatus: 'UNVERIFIED' as const,
            defectNote: undefined,
            verifiedAt: undefined,
          }
        : doc,
    );
    return {
      ...item,
      documents,
      documentStatus: computeDocumentStatus(documents),
    };
  });
}
/** The stored file of a document (with the session), for the inline preview and download. */
export function fetchExportDocumentFile(id: string, docType: ExportDocType): Promise<Blob> {
  return api.download(`${ENDPOINT}/${id}/documents/${docType}/file`);
}

// Removes an uploaded export document (restricted to allowed docs during revision).
export async function removeExportDocument(id: string, docType: ExportDocType): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}/remove`, {});
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!canEditDocument(item, docType)) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    const documents = item.documents.map((doc) =>
      doc.type === docType
        ? {
            ...doc,
            number: undefined,
            fileName: undefined,
            mimeType: undefined,
            fileUrl: undefined,
            verificationStatus: undefined,
            defectNote: undefined,
            verifiedAt: undefined,
            status: (doc.requiredBeforeDispatch ? 'MISSING' : 'PENDING') as ExportDocument['status'],
          }
        : doc,
    );
    return {
      ...item,
      documents,
      documentStatus: computeDocumentStatus(documents),
    };
  });
}

export async function verifyExportDocument(
  id: string,
  docType: ExportDocType,
  payload: ExportDocumentVerificationInput,
): Promise<ExportSaleItem> {
  const cleanNote = payload.defectNote?.trim() ?? '';
  if (payload.status === 'DEFECTIVE' && !cleanNote) {
    throw new MockApiError('DEFECT_NOTE_REQUIRED', 400);
  }
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}/verify`, {
      status: payload.status,
      defectNote: cleanNote || undefined,
    });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isDecidable(item.orderStatus)) {
      throw new MockApiError('NOT_VERIFIABLE', 409);
    }
    const target = item.documents.find((doc) => doc.type === docType);
    if (!target || target.status !== 'READY') {
      throw new MockApiError('DOCUMENT_NOT_UPLOADED', 409);
    }
    const now = new Date().toISOString();
    const documents = item.documents.map((doc) =>
      doc.type === docType
        ? {
            ...doc,
            verificationStatus: payload.status,
            defectNote: payload.status === 'DEFECTIVE' ? cleanNote : undefined,
            verifiedAt: payload.status === 'UNVERIFIED' ? undefined : now,
          }
        : doc,
    );
    return {
      ...item,
      documents,
      documentStatus: computeDocumentStatus(documents),
    };
  });
}

/** Sends a PENDING_DOCS order back for targeted revision (distinct from BR-09 cancellation). */
export async function requestExportSaleRevision(
  id: string,
  payload: ExportSaleRevisionRequestInput,
): Promise<ExportSaleItem> {
  const cleanNote = payload.note.trim();
  const allowedDocTypes = Array.from(new Set(payload.allowedDocTypes));
  const allowedFields = Array.from(new Set(payload.allowedFields));
  if (!cleanNote) {
    throw new MockApiError('REVISION_NOTE_REQUIRED', 400);
  }
  if (allowedDocTypes.length === 0 && allowedFields.length === 0) {
    throw new MockApiError('REVISION_ITEMS_REQUIRED', 400);
  }
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/request-revision`, {
      note: cleanNote,
      allowedDocTypes,
      allowedFields,
      docDefectNotes: payload.docDefectNotes,
    });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isDecidable(item.orderStatus)) {
      throw new MockApiError('NOT_REVISABLE', 409);
    }
    const now = new Date().toISOString();
    const docSet = new Set<ExportDocType>(allowedDocTypes);
    const cleanedDocNotes: Partial<Record<ExportDocType, string>> = {};
    const documents = item.documents.map((doc) => {
      if (!docSet.has(doc.type)) {
        // Prevent deadlock: if a previously marked defective doc was excluded from revision, reset to UNVERIFIED.
        if (doc.verificationStatus === 'DEFECTIVE') {
          return {
            ...doc,
            verificationStatus: 'UNVERIFIED' as const,
            defectNote: undefined,
            verifiedAt: undefined,
          };
        }
        return doc;
      }
      const customNote = payload.docDefectNotes?.[doc.type]?.trim();
      const resolvedNote = customNote || doc.defectNote || cleanNote;
      cleanedDocNotes[doc.type] = resolvedNote;
      if (doc.status === 'READY') {
        return {
          ...doc,
          verificationStatus: 'DEFECTIVE' as const,
          defectNote: resolvedNote,
          verifiedAt: now,
        };
      }
      return {
        ...doc,
        defectNote: resolvedNote,
      };
    });
    return {
      ...item,
      orderStatus: 'REVISION_REQUIRED',
      documents,
      documentStatus: computeDocumentStatus(documents),
      lastRevisionSummary: undefined,
      revisionRequest: {
        note: cleanNote,
        allowedDocTypes,
        allowedFields,
        docDefectNotes: Object.keys(cleanedDocNotes).length > 0 ? cleanedDocNotes : undefined,
        requestedAt: now,
      },
    };
  });
}

/** Resubmits a revised order back to PENDING_DOCS for re-verification (preserves untouched verified docs). */
export async function resubmitExportSaleRevision(id: string): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/resubmit-revision`, {});
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (item.orderStatus !== 'REVISION_REQUIRED') {
      throw new MockApiError('NOT_IN_REVISION', 409);
    }
    if (getPendingRevisionDocs(item).length > 0) {
      throw new MockApiError('REVISION_DOCS_PENDING', 409);
    }
    return {
      ...item,
      orderStatus: 'PENDING_DOCS',
      lastRevisionSummary: item.revisionRequest
        ? {
            note: item.revisionRequest.note,
            allowedDocTypes: item.revisionRequest.allowedDocTypes,
            allowedFields: item.revisionRequest.allowedFields,
            resubmittedAt: new Date().toISOString(),
          }
        : undefined,
      revisionRequest: undefined,
      documentStatus: computeDocumentStatus(item.documents),
    };
  });
}

/**
 * Release for dispatch (BR-12 verified -> DOCS_READY) or cancel/reject with an audit reason (FR-03 / BR-09).
 */
export async function decideExportSale(
  id: string,
  decision: ExportSaleDecision,
  reason: string,
): Promise<ExportSaleItem> {
  const cleanReason = reason.trim();
  if (decision === 'REJECTED' && !cleanReason) {
    throw new MockApiError('REASON_REQUIRED', 400);
  }
  if (!USE_MOCK_API) {
    const action = decision === 'APPROVED' ? 'approve' : 'reject';
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/${action}`, { reason: cleanReason });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (decision === 'APPROVED') {
      if (!isDecidable(item.orderStatus)) throw new MockApiError('ALREADY_DECIDED', 409);
      if (!isReadyForDispatchRelease(item)) {
        throw new MockApiError('BR12_DOCUMENTS_UNVERIFIED', 409);
      }
      return {
        ...item,
        orderStatus: 'DOCS_READY',
        documentStatus: 'APPROVED',
        revisionRequest: undefined,
        lastRevisionSummary: undefined,
        decisionReason: cleanReason || undefined,
      };
    }

    if (!isCancellable(item.orderStatus)) throw new MockApiError('ALREADY_DECIDED', 409);
    return {
      ...item,
      orderStatus: 'CANCELLED',
      revisionRequest: undefined,
      lastRevisionSummary: undefined,
      decisionReason: cleanReason || undefined,
    };
  });
}

/** Marks a DOCS_READY export order as physically dispatched (Transport authority). */
export async function dispatchExportSale(id: string, payload: ExportSaleDispatchInput): Promise<ExportSaleItem> {
  const cleanDate = payload.dispatchDate.trim();
  const cleanNote = payload.note?.trim() ?? '';
  if (!cleanDate) {
    throw new MockApiError('DISPATCH_DATE_REQUIRED', 400);
  }
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/dispatch`, {
      dispatchDate: cleanDate,
      note: cleanNote || undefined,
    });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isDispatchable(item.orderStatus)) {
      throw new MockApiError('NOT_DISPATCHABLE', 409);
    }
    const orderDate = item.orderDate ? item.orderDate.slice(0, 10) : '';
    if (orderDate && cleanDate < orderDate) {
      throw new MockApiError('DISPATCH_BEFORE_ORDER', 400);
    }
    return {
      ...item,
      orderStatus: 'DISPATCHED',
      dispatchDate: cleanDate,
      dispatchNote: cleanNote || undefined,
    };
  });
}
function changeMockItem(id: string, change: (item: ExportSaleItem) => ExportSaleItem): ExportSaleItem {
  const items = readItems();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  const updated = { ...change(current), updatedAt: new Date().toISOString() };
  writeMock(
    EXPORT_SALES_MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}
