/**
 * FR-43 Export Sales – backend calls.
 *
 * Keep USE_MOCK = true until the backend endpoint is confirmed in docs/api/.
 * Endpoint path will come from the backend team (sales/fr43_export_sales).
 */
import { api } from '@/shared/lib/api-client';

import type { ExportSaleCreateInput, ExportSaleItem } from '../types/export-sales.types';

const ENDPOINT = '/sales/fr43_export_sales'; // TODO: confirm with backend team
const USE_MOCK = true; // TODO: set to false when the backend endpoint is ready

const MOCK_ITEMS: ExportSaleItem[] = [
  {
    id: '1',
    reference: 'EXP-001',
    customerName: 'Al Noor Trading LLC',
    destinationCountry: 'UAE',
    volumeM3: 42.5,
    totalValueLkr: 3_820_000,
    orderStatus: 'DISPATCHED',
    documentStatus: 'APPROVED',
    orderDate: '2026-11-01T00:00:00Z',
    dispatchDate: '2026-11-14T00:00:00Z',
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
    orderDate: '2026-11-08T00:00:00Z',
    dispatchDate: null,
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
    orderDate: '2026-11-15T00:00:00Z',
    dispatchDate: null,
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
    orderDate: '2026-11-20T00:00:00Z',
    dispatchDate: null,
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
    orderDate: '2026-10-10T00:00:00Z',
    dispatchDate: '2026-10-22T00:00:00Z',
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
    orderDate: '2026-11-05T00:00:00Z',
    dispatchDate: null,
  },
];

export async function listExportSales(): Promise<ExportSaleItem[]> {
  if (USE_MOCK) return MOCK_ITEMS;
  return api.get<ExportSaleItem[]>(ENDPOINT);
}

export async function createExportSale(input: ExportSaleCreateInput): Promise<ExportSaleItem> {
  if (USE_MOCK) {
    return {
      id: String(Date.now()),
      reference: `EXP-${String(MOCK_ITEMS.length + 1).padStart(3, '0')}`,
      customerName: input.customerName,
      destinationCountry: input.destinationCountry,
      volumeM3: input.volumeM3,
      totalValueLkr: input.totalValueLkr,
      orderStatus: 'DRAFT',
      documentStatus: 'MISSING',
      orderDate: input.orderDate,
      dispatchDate: null,
    };
  }
  return api.post<ExportSaleItem>(ENDPOINT, input);
}

