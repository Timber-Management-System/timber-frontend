import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { formatDate } from '@/shared/lib/format';

import type {
  QuotationRecord,
  QuotationStatus,
  SalesOrderLineDisplay,
  SalesOrderProgressStatus,
  SalesOrderRecord,
  StockReservationStatus,
} from '../types/quotation.types';

const QUOTATIONS_ENDPOINT = '/sales/quotations';
const ORDERS_ENDPOINT = '/sales/orders';
const CUSTOMERS_ENDPOINT = '/sales/customers';
/** FR-05 species master data and FR-29 stock items (the backend has no /admin/species or /inventory/stock-items). */
const SPECIES_ENDPOINT = '/master-data/species';
const STOCK_ITEMS_ENDPOINT = '/inventory/stock-overview';
const PRICE_LISTS_ENDPOINT = '/sales/price-lists';

export interface QuotationApiRow {
  id: number;
  quoteNo: string;
  customerId: number;
  customerName?: string | null;
  quoteDate: string | null;
  validUntil: string | null;
  discountPct?: number | string | null;
  totalLkr: number | string | null;
  status: string;
  approvedBy?: number | null;
  version: number;
  createdAt?: string | null;
}

export interface QuotationLineApiRow {
  id: number;
  quotationId: number;
  priceListId?: number | null;
  speciesId?: number | null;
  grade?: string | null;
  size?: string | null;
  quantityM3?: number | string | null;
  unitPrice?: number | string | null;
  lineTotal?: number | string | null;
  version: number;
}

export interface SalesOrderApiRow {
  id: number;
  orderNo: string;
  customerId: number;
  quotationId?: number | null;
  orderDate: string | null;
  expectedDate?: string | null;
  amountLkr: number | string | null;
  status: string;
  cancelReason?: string | null;
  version: number;
  createdAt?: string | null;
}

export interface SalesOrderLineApiRow {
  id: number;
  orderId: number;
  speciesId?: number | null;
  grade?: string | null;
  size?: string | null;
  quantityM3?: number | string | null;
  unitPrice?: number | string | null;
  dispatchedM3?: number | string | null;
  reservationId?: number | null;
  version: number;
}

export interface CustomerApiOption {
  id: number;
  customerCode: string;
  name: string | null;
  type?: string | null;
  creditLimit?: number | string | null;
  paymentTermsDays?: number | null;
  onHold?: boolean;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
}

export interface SpeciesApiOption {
  id: number;
  code: string;
  commonName?: string | null;
  name?: string | null;
  /** FR-05 returns the English name as nameEn. */
  nameEn?: string | null;
}

export interface StockItemApiRow {
  id: number;
  itemCode?: string;
  itemType?: string | null;
  speciesId?: number | null;
  grade?: string | null;
  size?: string | null;
  onHandM3?: number | string | null;
  reservedM3?: number | string | null;
}

export interface PriceListApiRow {
  id: number;
  speciesId?: number | null;
  grade?: string | null;
  size?: string | null;
  pricePerM3?: number | string | null;
  maxDiscountPct?: number | string | null;
  effectiveFrom?: string | null;
  status?: string;
}

const QUOTE_STATUS_LABEL: Record<string, QuotationStatus> = {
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

const ORDER_STATUS_LABEL: Record<string, SalesOrderProgressStatus> = {
  DRAFT: 'Draft',
  CONFIRMED: 'Confirmed',
  IN_PRODUCTION: 'In Production',
  READY: 'Ready',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

function formatTimeFromIso(iso?: string | null, fallbackSeq = 1): string {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    }
  }
  const hour24 = 8 + (fallbackSeq % 9);
  const minute = (fallbackSeq * 7) % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export function toQuotationRecord(
  row: QuotationApiRow,
  customerMap: Map<string, string> = new Map(),
): QuotationRecord {
  const isoDate = row.quoteDate ?? '';
  const validUntilIso = row.validUntil ?? '';
  const custIdStr = String(row.customerId);
  return {
    id: String(row.id),
    quoteNo: row.quoteNo,
    date: isoDate ? formatDate(isoDate, 'en') : '-',
    isoDate,
    customerId: custIdStr,
    customerName: row.customerName || customerMap.get(custIdStr) || `Customer #${row.customerId}`,
    validUntil: validUntilIso ? formatDate(validUntilIso, 'en') : '-',
    validUntilIso,
    discountPct: Number(row.discountPct ?? 0),
    totalLkr: Number(row.totalLkr ?? 0),
    status: QUOTE_STATUS_LABEL[row.status] ?? 'Draft',
    backendStatus: row.status,
    version: row.version ?? 0,
    createdAt: row.createdAt ?? undefined,
  };
}

function deriveOrderStockStatus(backendStatus: string): StockReservationStatus {
  if (backendStatus === 'CANCELLED') return 'Released';
  if (backendStatus === 'DRAFT') return 'Partial';
  return 'Reserved';
}

export function toSalesOrderRecord(
  row: SalesOrderApiRow,
  customerMap: Map<string, string> = new Map(),
  quoteMap: Map<string, string> = new Map(),
): SalesOrderRecord {
  const isoDate = row.orderDate ?? '';
  const custIdStr = String(row.customerId);
  const quoteIdStr = row.quotationId != null ? String(row.quotationId) : undefined;
  return {
    id: String(row.id),
    orderNo: row.orderNo,
    date: isoDate ? formatDate(isoDate, 'en') : '-',
    createdTime: formatTimeFromIso(row.createdAt, row.id),
    isoDate,
    expectedDate: row.expectedDate ? formatDate(row.expectedDate, 'en') : undefined,
    customerId: custIdStr,
    customerName: customerMap.get(custIdStr) || `Customer #${row.customerId}`,
    quotationId: quoteIdStr,
    fromQuoteNo: quoteIdStr ? quoteMap.get(quoteIdStr) || `QT-#${quoteIdStr}` : 'Direct Order',
    totalLkr: Number(row.amountLkr ?? 0),
    stockStatus: deriveOrderStockStatus(row.status),
    orderStatus: ORDER_STATUS_LABEL[row.status] ?? 'Draft',
    backendStatus: row.status,
    cancelReason: row.cancelReason ?? undefined,
    version: row.version ?? 0,
  };
}

export async function fetchReferenceLookups(): Promise<{
  customers: CustomerApiOption[];
  species: SpeciesApiOption[];
  stockItems: StockItemApiRow[];
  priceLists: PriceListApiRow[];
}> {
  if (USE_MOCK_API) {
    return {
      customers: [
        {
          id: 1,
          customerCode: 'CUS-001',
          name: 'Green Wood Traders',
          type: 'Wholesaler',
          creditLimit: 500000,
          paymentTermsDays: 30,
          contactName: 'BR-204918-W',
          phone: '+94 11 291 4402',
          email: 'orders@greenwoodtraders.lk',
          address: 'No. 48, Main Street, Peliyagoda, Gampaha',
        },
        {
          id: 2,
          customerCode: 'CUS-002',
          name: 'Evergreen Builders',
          type: 'Contractor',
          creditLimit: 350000,
          paymentTermsDays: 30,
          contactName: 'BR-441092-C',
          phone: '+94 77 934 1209',
          email: 'procurement@evergreenbuilders.lk',
          address: 'No. 89, Kandy Road, Kadawatha',
        },
      ],
      species: [
        { id: 1, code: 'TK', commonName: 'Teak' },
        { id: 2, code: 'MH', commonName: 'Mahogany' },
        { id: 3, code: 'JK', commonName: 'Jackwood' },
      ],
      stockItems: [
        { id: 1, itemType: 'Sawn Timber', speciesId: 1, grade: 'Grade A', size: '2 × 4 in', onHandM3: 15, reservedM3: 2.5 },
        { id: 2, itemType: 'Sawn Timber', speciesId: 2, grade: 'Grade B', size: '2 × 2 in', onHandM3: 10, reservedM3: 2.0 },
      ],
      priceLists: [
        { id: 1, speciesId: 1, grade: 'Grade A', size: '2 × 4 in', pricePerM3: 45000, status: 'APPROVED' },
        { id: 2, speciesId: 2, grade: 'Grade B', size: '2 × 2 in', pricePerM3: 32000, status: 'APPROVED' },
      ],
    };
  }

  const [customers, species, stockItems, priceLists] = await Promise.all([
    api.list<CustomerApiOption>(CUSTOMERS_ENDPOINT, { sort: 'name,asc' }).catch(() => []),
    api
      .list<SpeciesApiOption>(SPECIES_ENDPOINT, { sort: 'id,asc' })
      .then((rows) => rows.map((r) => ({ ...r, commonName: r.commonName ?? r.nameEn ?? null })))
      .catch(() => [] as SpeciesApiOption[]),
    api.list<StockItemApiRow>(STOCK_ITEMS_ENDPOINT, { sort: 'id,asc' }).catch(() => []),
    api.list<PriceListApiRow>(PRICE_LISTS_ENDPOINT, { sort: 'id,desc' }).catch(() => []),
  ]);

  return { customers, species, stockItems, priceLists: pricesInEffect(priceLists) };
}

/** Only approved prices that have taken effect can be quoted (FR-37), newest first. */
function pricesInEffect(rows: PriceListApiRow[]): PriceListApiRow[] {
  const today = new Date().toLocaleDateString('en-CA');
  return rows
    .filter((p) => p.status === 'APPROVED' && (!p.effectiveFrom || p.effectiveFrom <= today))
    .sort((a, b) => (b.effectiveFrom ?? '').localeCompare(a.effectiveFrom ?? '') || b.id - a.id);
}

export async function fetchQuotations(
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord[]> {
  if (USE_MOCK_API) return [];
  const rows = await api.list<QuotationApiRow>(QUOTATIONS_ENDPOINT, { sort: 'id,desc' });
  return rows.map((r) => toQuotationRecord(r, customerMap));
}

export async function fetchQuotationLines(
  quotationId: string,
  speciesMap: Map<number, string> = new Map(),
): Promise<SalesOrderLineDisplay[]> {
  if (USE_MOCK_API) return [];
  const rows = await api.get<QuotationLineApiRow[]>(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/lines`,
  );
  return rows.map((l) => {
    const speciesName =
      (l.speciesId != null ? speciesMap.get(l.speciesId) : undefined) ||
      (l.speciesId != null ? `Species #${l.speciesId}` : 'Timber');
    const grade = l.grade || 'Grade A';
    const qtyM3 = Number(l.quantityM3 ?? 0);
    const unitPriceLkr = Number(l.unitPrice ?? 0);
    const totalLkr = l.lineTotal != null ? Number(l.lineTotal) : qtyM3 * unitPriceLkr;
    return {
      id: String(l.id),
      product: 'Sawn Timber',
      speciesId: l.speciesId ?? null,
      speciesName,
      grade,
      speciesGrade: `${speciesName} / ${grade}`,
      size: l.size || '-',
      qtyM3,
      unitPriceLkr,
      totalLkr,
    };
  });
}

export interface CreateQuotationInput {
  customerId: number;
  quoteDate: string;
  validUntil: string;
  discountPct?: number;
  submitForApproval?: boolean;
  lines: Array<{
    priceListId?: number | null;
    speciesId?: number | null;
    grade: string;
    size: string;
    quantityM3: number;
    unitPrice: number;
  }>;
}

export async function createQuotationWithLines(
  input: CreateQuotationInput,
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord> {
  const subtotal = input.lines.reduce((s, l) => s + l.quantityM3 * l.unitPrice, 0);
  const created = await api.post<QuotationApiRow>(QUOTATIONS_ENDPOINT, {
    customerId: input.customerId,
    quoteDate: input.quoteDate,
    validUntil: input.validUntil,
    discountPct: input.discountPct ?? 0,
    totalLkr: subtotal,
  });

  for (const line of input.lines) {
    await api.post<QuotationLineApiRow>(
      `${QUOTATIONS_ENDPOINT}/${created.id}/lines`,
      {
        priceListId: line.priceListId ?? null,
        speciesId: line.speciesId ?? null,
        grade: line.grade,
        size: line.size,
        quantityM3: line.quantityM3,
        unitPrice: line.unitPrice,
        lineTotal: Number((line.quantityM3 * line.unitPrice).toFixed(2)),
      },
    );
  }

  let latest = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${created.id}`);
  if (input.submitForApproval) {
    latest = await api.post<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${latest.id}/submit`, {
      version: latest.version,
    });
  }

  return toQuotationRecord(latest, customerMap);
}

export async function updateQuotationHeader(
  quotationId: string,
  payload: {
    customerId?: number;
    quoteDate?: string;
    validUntil?: string;
    discountPct?: number;
    version: number;
  },
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord> {
  const updated = await api.put<QuotationApiRow>(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`,
    payload,
  );
  return toQuotationRecord(updated, customerMap);
}

export async function submitQuotation(
  quotationId: string,
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord> {
  const current = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`);
  const updated = await api.post<QuotationApiRow>(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/submit`,
    { version: current.version },
  );
  return toQuotationRecord(updated, customerMap);
}

export async function approveQuotation(
  quotationId: string,
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord> {
  const current = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`);
  const updated = await api.post<QuotationApiRow>(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/approve`,
    { version: current.version },
  );
  return toQuotationRecord(updated, customerMap);
}

export async function sendQuotation(
  quotationId: string,
  customerMap: Map<string, string> = new Map(),
): Promise<QuotationRecord> {
  const current = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`);
  const updated = await api.post<QuotationApiRow>(
    `${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/send`,
    { version: current.version },
  );
  return toQuotationRecord(updated, customerMap);
}

/** Converts an approved/sent quotation into a sales order (FR-36). */
export async function convertQuotationToOrder(quotationId: string): Promise<void> {
  if (USE_MOCK_API) return;
  const current = await api.get<QuotationApiRow>(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}`);
  await api.post(`${QUOTATIONS_ENDPOINT}/${encodeURIComponent(quotationId)}/convert`, {
    version: current.version,
  });
}

export async function fetchSalesOrders(
  customerMap: Map<string, string> = new Map(),
  quoteMap: Map<string, string> = new Map(),
): Promise<SalesOrderRecord[]> {
  if (USE_MOCK_API) return [];
  const rows = await api.list<SalesOrderApiRow>(ORDERS_ENDPOINT, { sort: 'id,desc' });
  return rows.map((r) => toSalesOrderRecord(r, customerMap, quoteMap));
}

export async function fetchSalesOrderLines(
  orderId: string,
  speciesMap: Map<number, string> = new Map(),
): Promise<SalesOrderLineDisplay[]> {
  if (USE_MOCK_API) return [];
  const rows = await api.get<SalesOrderLineApiRow[]>(
    `${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}/lines`,
  );
  return rows.map((l) => {
    const speciesName =
      (l.speciesId != null ? speciesMap.get(l.speciesId) : undefined) ||
      (l.speciesId != null ? `Species #${l.speciesId}` : 'Timber');
    const grade = l.grade || 'Grade A';
    const qtyM3 = Number(l.quantityM3 ?? 0);
    const unitPriceLkr = Number(l.unitPrice ?? 0);
    return {
      id: String(l.id),
      product: 'Sawn Timber',
      speciesId: l.speciesId ?? null,
      speciesName,
      grade,
      speciesGrade: `${speciesName} / ${grade}`,
      size: l.size || '-',
      qtyM3,
      unitPriceLkr,
      totalLkr: qtyM3 * unitPriceLkr,
      dispatchedM3: Number(l.dispatchedM3 ?? 0),
      reservationId: l.reservationId ?? null,
    };
  });
}

export async function confirmSalesOrder(orderId: string): Promise<void> {
  const current = await api.get<SalesOrderApiRow>(`${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}`);
  await api.post(`${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}/confirm`, {
    version: current.version,
  });
}

export async function cancelSalesOrder(orderId: string, reason: string): Promise<void> {
  const current = await api.get<SalesOrderApiRow>(`${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}`);
  await api.post(`${ORDERS_ENDPOINT}/${encodeURIComponent(orderId)}/cancel`, {
    version: current.version,
    reason,
  });
}
