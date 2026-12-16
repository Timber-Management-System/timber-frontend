import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { formatDate } from '@/shared/lib/format';

import type { QuotationRecord, QuotationStatus } from '../types/quotation.types';

/** SDD 10.10: served by the backend under /api/v1 through the shared api-client (session, CSRF, errors). */
const QUOTATIONS_ENDPOINT = '/sales/quotations';

/** One sales.quotations row as the backend sends it (FR-36 QuotationResponse). */
export interface QuotationApiRow {
  id: number;
  quoteNo: string;
  customerId: number;
  customerName?: string | null;
  quoteDate: string | null;
  validUntil: string | null;
  totalLkr: number | string | null;
  status: string;
  version: number;
}

/** Backend status codes to the labels this screen shows. */
const STATUS_LABEL: Record<string, QuotationStatus> = {
  DRAFT: 'Draft',
  PENDING: 'Pending',
  PENDING_APPROVAL: 'Pending',
  APPROVED: 'Approved',
  SENT: 'Sent',
  ACCEPTED: 'Approved',
  REJECTED: 'Expired',
  EXPIRED: 'Expired',
  CONVERTED: 'Converted',
};

export function toQuotationRecord(row: QuotationApiRow): QuotationRecord {
  const isoDate = row.quoteDate ?? '';
  return {
    id: String(row.id),
    quoteNo: row.quoteNo,
    date: isoDate ? formatDate(isoDate, 'en') : '',
    isoDate,
    customerId: String(row.customerId),
    customerName: row.customerName ?? '',
    validUntil: row.validUntil ? formatDate(row.validUntil, 'en') : '',
    totalLkr: Number(row.totalLkr ?? 0),
    status: STATUS_LABEL[row.status] ?? 'Draft',
  };
}

export const MOCK_QUOTATIONS: QuotationRecord[] = [
  {
    id: 'q-216',
    quoteNo: 'QUO-2026-0216',
    date: '16 Nov 2026',
    isoDate: '2026-11-16',
    customerId: '1',
    customerName: 'Green Wood Traders',
    validUntil: '30 Nov 2026',
    totalLkr: 245000,
    status: 'Sent',
  },
  {
    id: 'q-215',
    quoteNo: 'QUO-2026-0215',
    date: '14 Nov 2026',
    isoDate: '2026-11-14',
    customerId: '2',
    customerName: 'Evergreen Builders',
    validUntil: '28 Nov 2026',
    totalLkr: 185000,
    status: 'Approved',
  },
  {
    id: 'q-214',
    quoteNo: 'QUO-2026-0214',
    date: '12 Nov 2026',
    isoDate: '2026-11-12',
    customerId: '3',
    customerName: 'Northstar Furniture',
    validUntil: '26 Nov 2026',
    totalLkr: 320000,
    status: 'Pending',
  },
  {
    id: 'q-213',
    quoteNo: 'QUO-2026-0213',
    date: '10 Nov 2026',
    isoDate: '2026-11-10',
    customerId: '4',
    customerName: 'Cedar Creek Supplies',
    validUntil: '17 Nov 2026',
    totalLkr: 42500,
    status: 'Expired',
  },
  {
    id: 'q-212',
    quoteNo: 'QUO-2026-0212',
    date: '08 Nov 2026',
    isoDate: '2026-11-08',
    customerId: '5',
    customerName: 'Oakwood Timber Co.',
    validUntil: '22 Nov 2026',
    totalLkr: 510000,
    status: 'Converted',
  },
  {
    id: 'q-211',
    quoteNo: 'QUO-2026-0211',
    date: '05 Nov 2026',
    isoDate: '2026-11-05',
    customerId: '6',
    customerName: 'Pinecrest Construction',
    validUntil: '19 Nov 2026',
    totalLkr: 140000,
    status: 'Draft',
  },
];

export async function fetchQuotations(): Promise<QuotationRecord[]> {
  if (USE_MOCK_API) return MOCK_QUOTATIONS;
  const rows = await api.list<QuotationApiRow>(QUOTATIONS_ENDPOINT, { sort: 'quoteDate,desc' });
  return rows.map(toQuotationRecord);
}

/** Converts an accepted quotation into a sales order (FR-36.3). */
export async function convertQuotationToOrder(quotationId: string): Promise<void> {
  if (USE_MOCK_API) return;
  const current = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`);
  await api.post(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/convert`, { version: current.version });
}
