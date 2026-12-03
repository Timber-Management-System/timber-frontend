/**
 * FR-43 Export Sales - mock-store seed records and session blob URL registry.
 * Used only while NEXT_PUBLIC_USE_MOCK_API=true; ignored once backend API is active.
 */
import type { ExportDocument, ExportSaleItem } from '../types/export-sales.types';

export const EXPORT_SALES_MOCK_KEY = 'export-sales-orders-v3';

export type MockDocumentPreset = 'ALL_VERIFIED' | 'ALL_UPLOADED_UNVERIFIED' | 'S0812_BLOCKED' | 'NEW_ORDER';

/** Tracks object URLs created in the current browser session (blob URLs expire on reload). */
const sessionBlobUrls = new Set<string>();

export function registerMockFileUrl(url: string | undefined): void {
  if (url && url.startsWith('blob:')) {
    sessionBlobUrls.add(url);
  }
}

/**
 * Returns a safe preview URL if usable:
 * - Backend/data URLs pass through unchanged.
 * - Mock `blob:` URLs only pass through if created during this browser session.
 */
export function resolvePreviewFileUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('blob:')) {
    return sessionBlobUrls.has(url) ? url : undefined;
  }
  return url;
}

export function buildDefaultDocuments(seq: string, preset: MockDocumentPreset): ExportDocument[] {
  if (preset === 'ALL_VERIFIED' || preset === 'ALL_UPLOADED_UNVERIFIED') {
    const verificationStatus = preset === 'ALL_VERIFIED' ? ('VERIFIED' as const) : ('UNVERIFIED' as const);
    const verifiedAt = preset === 'ALL_VERIFIED' ? '2026-11-22T14:00:00Z' : undefined;
    return [
      {
        type: 'EXPORT_PERMIT',
        number: `EP-${seq}`,
        issuedBy: 'Forest Department',
        fileName: `EP-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
        requiredBeforeDispatch: true,
      },
      {
        type: 'COMMERCIAL_INVOICE',
        number: `CI-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `CI-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
        requiredBeforeDispatch: true,
      },
      {
        type: 'PACKING_LIST',
        number: `PL-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `PL-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
        requiredBeforeDispatch: true,
      },
      {
        type: 'PHYTOSANITARY',
        number: `PHY-${seq}`,
        issuedBy: 'NPQS',
        fileName: `PHY-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
        requiredBeforeDispatch: true,
      },
      {
        type: 'CERTIFICATE_OF_ORIGIN',
        number: `CO-${seq}`,
        issuedBy: 'Chamber of Commerce',
        fileName: `CO-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
        requiredBeforeDispatch: false,
      },
      {
        type: 'BILL_OF_LADING',
        number: `BL-${seq}`,
        issuedBy: 'Shipping line',
        fileName: `BL-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus,
        verifiedAt,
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
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus: 'UNVERIFIED',
        requiredBeforeDispatch: true,
      },
      {
        type: 'PACKING_LIST',
        number: `PL-${seq}`,
        issuedBy: 'Timber Co.',
        fileName: `PL-${seq}.pdf`,
        mimeType: 'application/pdf',
        status: 'READY',
        verificationStatus: 'UNVERIFIED',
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

export function seedExportSales(): ExportSaleItem[] {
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
      documents: buildDefaultDocuments('0001', 'ALL_VERIFIED'),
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
      documents: buildDefaultDocuments('0002', 'ALL_VERIFIED').map((doc) =>
        doc.afterLoading
          ? {
              ...doc,
              number: undefined,
              fileName: undefined,
              mimeType: undefined,
              status: 'PENDING',
              verificationStatus: undefined,
              verifiedAt: undefined,
            }
          : doc,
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
      documentStatus: 'PENDING',
      orderDate: '2026-11-15',
      etd: '2026-12-10',
      dispatchDate: null,
      note: 'All pre-dispatch documents uploaded; awaiting Management verification and release.',
      documents: buildDefaultDocuments('0003', 'ALL_UPLOADED_UNVERIFIED').map((doc) =>
        doc.afterLoading
          ? {
              ...doc,
              number: undefined,
              fileName: undefined,
              mimeType: undefined,
              status: 'PENDING',
              verificationStatus: undefined,
            }
          : doc,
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
      documents: buildDefaultDocuments('0005', 'ALL_VERIFIED'),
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
