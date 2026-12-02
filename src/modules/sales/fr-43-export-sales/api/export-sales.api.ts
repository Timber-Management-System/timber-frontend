/**
 * FR-43 Export Sales - backend calls and mock-store persistence.
 *
 * Uses mock data kept in the browser (src/shared/lib/mock-store.ts) while
 * NEXT_PUBLIC_USE_MOCK_API=true so create / edit / upload / release survive reloads.
 * Replace ENDPOINT with the real path from docs/api/ when the backend contract is ready.
 *
 * No delete function on purpose (BR-09): records are adjusted or cancelled with a reason.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { computeDocumentStatus, getBlockingDocuments, isDecidable, isEditable } from '../components/status';
import type {
  ExportDocType,
  ExportDocument,
  ExportDocumentUploadInput,
  ExportSaleDecision,
  ExportSaleInput,
  ExportSaleItem,
} from '../types/export-sales.types';

const ENDPOINT = '/sales/fr43_export_sales'; // TODO: confirm exact path in docs/api/
const MOCK_KEY = 'export-sales-orders-v2';

/** `draft: true` = "Save as draft" (not submitted for document clearance yet). */
export interface SaveOptions {
  draft: boolean;
}

function buildDefaultDocuments(seq: string, preset: 'ALL_READY' | 'S0812_BLOCKED' | 'NEW_ORDER'): ExportDocument[] {
  if (preset === 'ALL_READY') {
    return [
      {
        type: 'EXPORT_PERMIT',
        number: `EP-${seq}`,
        issuedBy: 'Forest Department',
        fileName: `EP-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'COMMERCIAL_INVOICE',
        number: `CI-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `CI-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'PACKING_LIST',
        number: `PL-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `PL-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'PHYTOSANITARY',
        number: `PHY-${seq}`,
        issuedBy: 'NPQS',
        fileName: `PHY-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'CERTIFICATE_OF_ORIGIN',
        number: `CO-${seq}`,
        issuedBy: 'Chamber of Commerce',
        fileName: `CO-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: false,
      },
      {
        type: 'BILL_OF_LADING',
        number: `BL-${seq}`,
        issuedBy: 'Shipping line',
        fileName: `BL-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: false,
        afterLoading: true,
      },
    ];
  }

  if (preset === 'S0812_BLOCKED') {
    return [
      {
        type: 'EXPORT_PERMIT',
        issuedBy: 'Forest Department',
        status: 'MISSING',
        requiredBeforeDispatch: true,
      },
      {
        type: 'COMMERCIAL_INVOICE',
        number: `CI-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `CI-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'PACKING_LIST',
        number: `PL-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `PL-${seq}.pdf`,
        status: 'READY',
        requiredBeforeDispatch: true,
      },
      {
        type: 'PHYTOSANITARY',
        issuedBy: 'NPQS',
        status: 'MISSING',
        requiredBeforeDispatch: true,
      },
      {
        type: 'CERTIFICATE_OF_ORIGIN',
        issuedBy: 'Chamber of Commerce',
        status: 'PENDING',
        requiredBeforeDispatch: false,
      },
      {
        type: 'BILL_OF_LADING',
        issuedBy: 'Shipping line',
        status: 'PENDING',
        requiredBeforeDispatch: false,
        afterLoading: true,
      },
    ];
  }

  return [
    {
      type: 'EXPORT_PERMIT',
      issuedBy: 'Forest Department',
      status: 'MISSING',
      requiredBeforeDispatch: true,
    },
    {
      type: 'COMMERCIAL_INVOICE',
      issuedBy: 'Timber Co.',
      status: 'PENDING',
      requiredBeforeDispatch: true,
    },
    {
      type: 'PACKING_LIST',
      issuedBy: 'Timber Co.',
      status: 'PENDING',
      requiredBeforeDispatch: true,
    },
    {
      type: 'PHYTOSANITARY',
      issuedBy: 'NPQS',
      status: 'MISSING',
      requiredBeforeDispatch: true,
    },
    {
      type: 'CERTIFICATE_OF_ORIGIN',
      issuedBy: 'Chamber of Commerce',
      status: 'PENDING',
      requiredBeforeDispatch: false,
    },
    {
      type: 'BILL_OF_LADING',
      issuedBy: 'Shipping line',
      status: 'PENDING',
      requiredBeforeDispatch: false,
      afterLoading: true,
    },
  ];
}

function seed(): ExportSaleItem[] {
  return [
    {
      id: '7',
      reference: 'EXP-007',
      salesOrderRef: 'SO-EXP-007',
      customerName: 'Nordic Wood AB',
      destinationCountry: 'Sweden',
      incoterm: 'FOB Colombo',
      currency: 'USD',
      speciesGrade: 'Teak A',
      container: '1 × 20 ft',
      volumeM3: 24.0,
      totalValue: 43_200,
      orderStatus: 'PENDING_DOCS',
      documentStatus: 'MISSING',
      orderDate: '2026-11-24',
      etd: '2026-12-05',
      dispatchDate: null,
      note: 'Vessel cut-off 03 Dec; awaiting Forest Department permit & NPQS inspection.',
      documents: buildDefaultDocuments('0007', 'S0812_BLOCKED'),
      updatedAt: '2026-11-28T09:15:00Z',
    },
    {
      id: '1',
      reference: 'EXP-001',
      salesOrderRef: 'SO-EXP-001',
      customerName: 'Al Noor Trading LLC',
      destinationCountry: 'UAE',
      incoterm: 'CIF Jebel Ali',
      currency: 'USD',
      speciesGrade: 'Teak A',
      container: '2 × 20 ft',
      volumeM3: 42.5,
      totalValue: 74_800,
      orderStatus: 'DISPATCHED',
      documentStatus: 'APPROVED',
      orderDate: '2026-11-01',
      etd: '2026-11-15',
      dispatchDate: '2026-11-14',
      documents: buildDefaultDocuments('0001', 'ALL_READY'),
      decisionReason: 'All export documents verified against Forest Department quota.',
      updatedAt: '2026-11-14T10:30:00Z',
    },
    {
      id: '2',
      reference: 'EXP-002',
      salesOrderRef: 'SO-EXP-002',
      customerName: 'Greenwood Imports Ltd',
      destinationCountry: 'UK',
      incoterm: 'FOB Colombo',
      currency: 'GBP',
      speciesGrade: 'Mahogany A',
      container: '1 × 20 ft',
      volumeM3: 18.0,
      totalValue: 26_400,
      orderStatus: 'DOCS_READY',
      documentStatus: 'APPROVED',
      orderDate: '2026-11-08',
      etd: '2026-12-02',
      dispatchDate: null,
      documents: buildDefaultDocuments('0002', 'ALL_READY').map((doc) =>
        doc.afterLoading ? { ...doc, number: undefined, fileName: undefined, status: 'PENDING' } : doc,
      ),
      decisionReason: 'NPQS phytosanitary clearance and export permit confirmed.',
      updatedAt: '2026-11-22T14:15:00Z',
    },
    {
      id: '3',
      reference: 'EXP-003',
      salesOrderRef: 'SO-EXP-003',
      customerName: 'Timber House GmbH',
      destinationCountry: 'Germany',
      incoterm: 'CIF Hamburg',
      currency: 'EUR',
      speciesGrade: 'Teak A',
      container: '1 × 40 ft',
      volumeM3: 30.0,
      totalValue: 51_000,
      orderStatus: 'PENDING_DOCS',
      documentStatus: 'APPROVED',
      orderDate: '2026-11-15',
      etd: '2026-12-10',
      dispatchDate: null,
      note: 'All pre-dispatch documents uploaded; ready for Management release.',
      documents: buildDefaultDocuments('0003', 'ALL_READY').map((doc) =>
        doc.afterLoading ? { ...doc, number: undefined, fileName: undefined, status: 'PENDING' } : doc,
      ),
      updatedAt: '2026-11-26T08:40:00Z',
    },
    {
      id: '4',
      reference: 'EXP-004',
      salesOrderRef: 'SO-EXP-004',
      customerName: 'Pacific Hardwood Co.',
      destinationCountry: 'Australia',
      incoterm: 'CFR Sydney',
      currency: 'AUD',
      speciesGrade: 'Jack A',
      container: '2 × 40 ft',
      volumeM3: 55.8,
      totalValue: 96_500,
      orderStatus: 'DRAFT',
      documentStatus: 'MISSING',
      orderDate: '2026-11-20',
      etd: '2026-12-18',
      dispatchDate: null,
      documents: buildDefaultDocuments('0004', 'NEW_ORDER'),
      updatedAt: '2026-11-20T11:45:00Z',
    },
    {
      id: '5',
      reference: 'EXP-005',
      salesOrderRef: 'SO-EXP-005',
      customerName: 'Al Noor Trading LLC',
      destinationCountry: 'UAE',
      incoterm: 'CIF Jebel Ali',
      currency: 'USD',
      speciesGrade: 'Mahogany B',
      container: '1 × 20 ft',
      volumeM3: 25.0,
      totalValue: 39_500,
      orderStatus: 'DELIVERED',
      documentStatus: 'APPROVED',
      orderDate: '2026-10-10',
      etd: '2026-10-23',
      dispatchDate: '2026-10-22',
      documents: buildDefaultDocuments('0005', 'ALL_READY'),
      updatedAt: '2026-10-28T16:00:00Z',
    },
    {
      id: '6',
      reference: 'EXP-006',
      salesOrderRef: 'SO-EXP-006',
      customerName: 'Nordic Timber AS',
      destinationCountry: 'Norway',
      incoterm: 'FOB Colombo',
      currency: 'EUR',
      speciesGrade: 'Teak B',
      container: '1 × 20 ft',
      volumeM3: 12.5,
      totalValue: 19_200,
      orderStatus: 'CANCELLED',
      documentStatus: 'MISSING',
      orderDate: '2026-11-05',
      etd: '2026-11-28',
      dispatchDate: null,
      documents: buildDefaultDocuments('0006', 'NEW_ORDER'),
      decisionReason: 'Buyer cancelled shipment prior to export permit issue.',
      updatedAt: '2026-11-06T13:20:00Z',
    },
  ];
}

const readItems = () => readMock(MOCK_KEY, seed);

export async function listExportSales(): Promise<ExportSaleItem[]> {
  if (!USE_MOCK_API) return api.get<ExportSaleItem[]>(ENDPOINT);
  await mockDelay();
  return readItems();
}

export async function createExportSale(input: ExportSaleInput, options: SaveOptions): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) return api.post<ExportSaleItem>(ENDPOINT, { ...input, draft: options.draft });
  await mockDelay();
  const items = readItems();
  const maxSeq = items.reduce((max, existing) => {
    const num = Number(existing.reference.replace(/\D/g, ''));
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
  writeMock(MOCK_KEY, [item, ...items]);
  return item;
}

/** Saves edits. Submitting a draft (`draft: false`) moves it to PENDING_DOCS. */
export async function updateExportSale(
  id: string,
  input: ExportSaleInput,
  options: SaveOptions,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) return api.put<ExportSaleItem>(`${ENDPOINT}/${id}`, { ...input, draft: options.draft });
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isEditable(item.orderStatus) || (options.draft && item.orderStatus !== 'DRAFT')) {
      throw new MockApiError('NOT_EDITABLE', 409);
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

/** Attaches/updates one export document on an order and recalculates BR-12 readiness. */
export async function uploadExportDocument(
  id: string,
  docType: ExportDocType,
  payload: ExportDocumentUploadInput,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}`, payload);
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isEditable(item.orderStatus)) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    const documents = item.documents.map((doc) =>
      doc.type === docType
        ? {
            ...doc,
            number: payload.number.trim() || doc.number,
            fileName: payload.fileName,
            status: 'READY' as const,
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

/** Removes an uploaded export document from an editable order and recalculates BR-12 readiness. */
export async function removeExportDocument(id: string, docType: ExportDocType): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    // TODO: confirm exact document removal endpoint with backend team
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/documents/${docType}/remove`, {});
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isEditable(item.orderStatus)) {
      throw new MockApiError('NOT_EDITABLE', 409);
    }
    const documents = item.documents.map((doc) =>
      doc.type === docType
        ? {
            ...doc,
            number: undefined,
            fileName: undefined,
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

/**
 * Release for dispatch (BR-12 -> DOCS_READY) or cancel/reject with an audit reason (FR-03 / BR-09).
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
    if (!isDecidable(item.orderStatus)) throw new MockApiError('ALREADY_DECIDED', 409);
    if (decision === 'APPROVED' && getBlockingDocuments(item.documents).length > 0) {
      throw new MockApiError('BR12_MISSING_DOCUMENTS', 409);
    }
    return {
      ...item,
      orderStatus: decision === 'APPROVED' ? 'DOCS_READY' : 'CANCELLED',
      documentStatus: decision === 'APPROVED' ? 'APPROVED' : item.documentStatus,
      decisionReason: cleanReason || undefined,
    };
  });
}

function changeMockItem(id: string, change: (item: ExportSaleItem) => ExportSaleItem): ExportSaleItem {
  const items = readItems();
  const current = items.find((i) => i.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  const updated = { ...change(current), updatedAt: new Date().toISOString() };
  writeMock(
    MOCK_KEY,
    items.map((i) => (i.id === id ? updated : i)),
  );
  return updated;
}
