// /**
//  * FR-43 Export Sales – backend calls.
//  *
//  * Keep USE_MOCK = true until the backend endpoint is confirmed in docs/api/.
//  * Endpoint path will come from the backend team (sales/fr43_export_sales).
//  */
// import { api } from '@/shared/lib/api-client';

// import type { ExportSaleCreateInput, ExportSaleItem } from '../types/export-sales.types';

// const ENDPOINT = '/sales/fr43_export_sales'; // TODO: confirm with backend team
// const USE_MOCK = true; // TODO: set to false when the backend endpoint is ready

// const MOCK_ITEMS: ExportSaleItem[] = [
//   {
//     id: '1',
//     reference: 'EXP-001',
//     customerName: 'Al Noor Trading LLC',
//     destinationCountry: 'UAE',
//     volumeM3: 42.5,
//     totalValueLkr: 3_820_000,
//     orderStatus: 'DISPATCHED',
//     documentStatus: 'APPROVED',
//     orderDate: '2026-11-01T00:00:00Z',
//     dispatchDate: '2026-11-14T00:00:00Z',
//   },
//   {
//     id: '2',
//     reference: 'EXP-002',
//     customerName: 'Greenwood Imports Ltd',
//     destinationCountry: 'UK',
//     volumeM3: 18.0,
//     totalValueLkr: 1_650_000,
//     orderStatus: 'DOCS_READY',
//     documentStatus: 'APPROVED',
//     orderDate: '2026-11-08T00:00:00Z',
//     dispatchDate: null,
//   },
//   {
//     id: '3',
//     reference: 'EXP-003',
//     customerName: 'Timber House GmbH',
//     destinationCountry: 'Germany',
//     volumeM3: 30.0,
//     totalValueLkr: 2_700_000,
//     orderStatus: 'PENDING_DOCS',
//     documentStatus: 'PENDING',
//     orderDate: '2026-11-15T00:00:00Z',
//     dispatchDate: null,
//   },
//   {
//     id: '4',
//     reference: 'EXP-004',
//     customerName: 'Pacific Hardwood Co.',
//     destinationCountry: 'Australia',
//     volumeM3: 55.8,
//     totalValueLkr: 5_020_000,
//     orderStatus: 'DRAFT',
//     documentStatus: 'MISSING',
//     orderDate: '2026-11-20T00:00:00Z',
//     dispatchDate: null,
//   },
//   {
//     id: '5',
//     reference: 'EXP-005',
//     customerName: 'Al Noor Trading LLC',
//     destinationCountry: 'UAE',
//     volumeM3: 25.0,
//     totalValueLkr: 2_250_000,
//     orderStatus: 'DELIVERED',
//     documentStatus: 'APPROVED',
//     orderDate: '2026-10-10T00:00:00Z',
//     dispatchDate: '2026-10-22T00:00:00Z',
//   },
//   {
//     id: '6',
//     reference: 'EXP-006',
//     customerName: 'Nordic Timber AS',
//     destinationCountry: 'Norway',
//     volumeM3: 12.5,
//     totalValueLkr: 980_000,
//     orderStatus: 'CANCELLED',
//     documentStatus: 'MISSING',
//     orderDate: '2026-11-05T00:00:00Z',
//     dispatchDate: null,
//   },
// ];

// export async function listExportSales(): Promise<ExportSaleItem[]> {
//   if (USE_MOCK) return MOCK_ITEMS;
//   return api.get<ExportSaleItem[]>(ENDPOINT);
// }

// export async function createExportSale(input: ExportSaleCreateInput): Promise<ExportSaleItem> {
//   if (USE_MOCK) {
//     return {
//       id: String(Date.now()),
//       reference: `EXP-${String(MOCK_ITEMS.length + 1).padStart(3, '0')}`,
//       customerName: input.customerName,
//       destinationCountry: input.destinationCountry,
//       volumeM3: input.volumeM3,
//       totalValueLkr: input.totalValueLkr,
//       orderStatus: 'DRAFT',
//       documentStatus: 'MISSING',
//       orderDate: input.orderDate,
//       dispatchDate: null,
//     };
//   }
//   return api.post<ExportSaleItem>(ENDPOINT, input);
// }


/**
 * FR-43 Export Sales - backend calls.
 *
 * Uses mock data persisted in the browser (src/shared/lib/mock-store.ts) while
 * NEXT_PUBLIC_USE_MOCK_API=true so create / edit / approve / reject survive reloads.
 * Replace ENDPOINT with the real path from docs/api/ when the backend contract is ready.
 *
 * No delete function on purpose (BR-09): records are adjusted or cancelled with a reason.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { isDecidable, isEditable } from '../components/status';
import type { ExportSaleDecision, ExportSaleInput, ExportSaleItem } from '../types/export-sales.types';

const ENDPOINT = '/sales/fr43_export_sales'; // TODO: confirm exact path in docs/api/
const MOCK_KEY = 'export-sales-orders';

/** `draft: true` = "Save as draft" (not submitted for document approval yet). */
export interface SaveOptions {
  draft: boolean;
}

function seed(): ExportSaleItem[] {
  return [
    {
      id: '1',
      reference: 'EXP-001',
      customerName: 'Al Noor Trading LLC',
      destinationCountry: 'UAE',
      volumeM3: 42.5,
      totalValueLkr: 3_820_000,
      orderStatus: 'DISPATCHED',
      documentStatus: 'APPROVED',
      orderDate: '2026-11-01',
      dispatchDate: '2026-11-14',
      decisionReason: 'Export permit and CusDec verified',
      updatedAt: '2026-11-14T10:30:00Z',
    },
    {
      id: '2',
      reference: 'EXP-002',
      customerName: 'Greenwood Imports Ltd',
      destinationCountry: 'UK',
      volumeM3: 18.0,
      totalValueLkr: 1_650_000,
      orderStatus: 'DOCS_READY',
      documentStatus: 'APPROVED',
      orderDate: '2026-11-08',
      dispatchDate: null,
      decisionReason: 'Phytosanitary clearance approved',
      updatedAt: '2026-11-12T14:15:00Z',
    },
    {
      id: '3',
      reference: 'EXP-003',
      customerName: 'Timber House GmbH',
      destinationCountry: 'Germany',
      volumeM3: 30.0,
      totalValueLkr: 2_700_000,
      orderStatus: 'PENDING_DOCS',
      documentStatus: 'PENDING',
      orderDate: '2026-11-15',
      dispatchDate: null,
      note: 'Waiting for Forest Department export permit stamp',
      updatedAt: '2026-11-15T09:00:00Z',
    },
    {
      id: '4',
      reference: 'EXP-004',
      customerName: 'Pacific Hardwood Co.',
      destinationCountry: 'Australia',
      volumeM3: 55.8,
      totalValueLkr: 5_020_000,
      orderStatus: 'DRAFT',
      documentStatus: 'MISSING',
      orderDate: '2026-11-20',
      dispatchDate: null,
      updatedAt: '2026-11-20T11:45:00Z',
    },
    {
      id: '5',
      reference: 'EXP-005',
      customerName: 'Al Noor Trading LLC',
      destinationCountry: 'UAE',
      volumeM3: 25.0,
      totalValueLkr: 2_250_000,
      orderStatus: 'DELIVERED',
      documentStatus: 'APPROVED',
      orderDate: '2026-10-10',
      dispatchDate: '2026-10-22',
      updatedAt: '2026-10-28T16:00:00Z',
    },
    {
      id: '6',
      reference: 'EXP-006',
      customerName: 'Nordic Timber AS',
      destinationCountry: 'Norway',
      volumeM3: 12.5,
      totalValueLkr: 980_000,
      orderStatus: 'CANCELLED',
      documentStatus: 'MISSING',
      orderDate: '2026-11-05',
      dispatchDate: null,
      decisionReason: 'Buyer cancelled shipment prior to permit issue',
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

export async function createExportSale(
  input: ExportSaleInput,
  options: SaveOptions,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) return api.post<ExportSaleItem>(ENDPOINT, { ...input, draft: options.draft });
  await mockDelay();
  const items = readItems();
  const item: ExportSaleItem = {
    ...input,
    id: String(Date.now()),
    reference: `EXP-${String(items.length + 1).padStart(3, '0')}`,
    orderStatus: options.draft ? 'DRAFT' : 'PENDING_DOCS',
    documentStatus: options.draft ? 'MISSING' : 'PENDING',
    dispatchDate: null,
    updatedAt: new Date().toISOString(),
  };
  writeMock(MOCK_KEY, [item, ...items]);
  return item;
}

/** Saves edits. Submitting a draft (`draft: false`) moves it to PENDING_DOCS for approval. */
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
      documentStatus: options.draft ? 'MISSING' : 'PENDING',
    };
  });
}

/** Approve export documents (BR-12 -> DOCS_READY) or reject/cancel the order with an audit reason (FR-03/BR-09). */
export async function decideExportSale(
  id: string,
  decision: ExportSaleDecision,
  reason: string,
): Promise<ExportSaleItem> {
  if (!USE_MOCK_API) {
    const action = decision === 'APPROVED' ? 'approve' : 'reject';
    return api.post<ExportSaleItem>(`${ENDPOINT}/${id}/${action}`, { reason });
  }
  await mockDelay();
  return changeMockItem(id, (item) => {
    if (!isDecidable(item.orderStatus)) throw new MockApiError('ALREADY_DECIDED', 409);
    return {
      ...item,
      orderStatus: decision === 'APPROVED' ? 'DOCS_READY' : 'CANCELLED',
      documentStatus: decision === 'APPROVED' ? 'APPROVED' : item.documentStatus,
      decisionReason: reason || undefined,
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