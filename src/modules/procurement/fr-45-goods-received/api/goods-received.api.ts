/**
 * FR-45 data access: goods received notes and supplier payments.
 *
 * In mock mode the records live in memory, so the screens still work until the page is reloaded.
 */

import { api, USE_MOCK_API } from '@/shared/lib/api-client';

export type GrnStatus = 'Received' | 'Pending';
export type PaymentStatus = 'Paid' | 'Pending';

export interface GrnItem {
  name: string;
  ordered: number;
  received: number;
  rejected: number;
  unit: string;
}

export interface Grn {
  id: string;
  number: string;
  poNumber: string;
  supplier: string;
  receivedDate: string;
  status: GrnStatus;
  reference: string;
  notes: string;
  quantity: number;
  version: number;
  items: GrnItem[];
}

export interface OutstandingLine {
  id: string;
  name: string;
  ordered: number;
  received: number;
  unit: string;
  /** Posting adds to stock only when the order line names a stock item. */
  inStock: boolean;
}

export interface GrnInput {
  poId: string;
  receivedDate: string;
  reference: string;
  notes: string;
  post: boolean;
  lines: { poLineId: string; received: number; rejected: number; rejectReason: string }[];
}

export interface SupplierPayment {
  id: string;
  number: string;
  supplier: string;
  poNumber: string;
  date: string;
  method: string;
  amount: number;
  status: PaymentStatus;
  reference: string;
  notes: string;
  version: number;
}

export interface PaymentInput {
  supplierId: string;
  poId: string;
  date: string;
  amount: number;
  method: string;
  reference: string;
  notes: string;
  status: PaymentStatus;
}

const REGISTER = '/procurement/goods-received-register';
const NOTES = '/procurement/goods-received';
const PAYMENTS = '/procurement/supplier-payments';

interface ApiNote {
  id: number;
  grnNo: string;
  poNo: string | null;
  supplierName: string | null;
  receivedOn: string | null;
  status: 'DRAFT' | 'POSTED';
  deliveryRef: string | null;
  notes: string | null;
  version: number;
  quantity: number;
  items: {
    name: string | null;
    ordered: number | null;
    received: number | null;
    rejected: number | null;
    unit: string | null;
  }[];
}

interface ApiOrderLine {
  id: number;
  description: string | null;
  quantity: number | null;
  receivedQty: number | null;
  unit: string | null;
  stockItemId: number | null;
}

interface ApiPayment {
  id: number;
  paymentNo: string;
  supplierName: string | null;
  poNo: string | null;
  paidOn: string;
  method: string;
  amount: number;
  status: 'PAID' | 'PENDING';
  reference: string | null;
  notes: string | null;
  version: number;
}

const toGrn = (row: ApiNote): Grn => ({
  id: String(row.id),
  number: row.grnNo,
  poNumber: row.poNo ?? '',
  supplier: row.supplierName ?? '',
  receivedDate: row.receivedOn ?? '',
  status: row.status === 'POSTED' ? 'Received' : 'Pending',
  reference: row.deliveryRef ?? '',
  notes: row.notes ?? '',
  quantity: row.quantity,
  version: row.version,
  items: row.items.map((item) => ({
    name: item.name ?? '',
    ordered: item.ordered ?? 0,
    received: item.received ?? 0,
    rejected: item.rejected ?? 0,
    unit: item.unit ?? '',
  })),
});

const toPayment = (row: ApiPayment): SupplierPayment => ({
  id: String(row.id),
  number: row.paymentNo,
  supplier: row.supplierName ?? '',
  poNumber: row.poNo ?? '',
  date: row.paidOn,
  method: row.method,
  amount: row.amount,
  status: row.status === 'PAID' ? 'Paid' : 'Pending',
  reference: row.reference ?? '',
  notes: row.notes ?? '',
  version: row.version,
});

/* ---------- mock records ---------- */

const mockGrns: Grn[] = [
  {
    id: '1',
    number: 'GRN-2026-001',
    poNumber: 'PO-2026-002',
    supplier: 'Green Wood Industries',
    receivedDate: '2026-11-25',
    status: 'Received',
    reference: 'DN-118',
    notes: '',
    quantity: 150,
    version: 0,
    items: [{ name: 'Teak logs', ordered: 150, received: 150, rejected: 0, unit: 'm3' }],
  },
];

const mockPayments: SupplierPayment[] = [
  { id: '1', number: 'PAY-2026-001', supplier: 'Lanka Timber Suppliers', poNumber: '', date: '2026-11-25', method: 'Bank Transfer', amount: 125000, status: 'Paid', reference: '', notes: '', version: 0 },
  { id: '2', number: 'PAY-2026-002', supplier: 'Green Wood Industries', poNumber: 'PO-2026-002', date: '2026-11-24', method: 'Cheque', amount: 85000, status: 'Pending', reference: '', notes: '', version: 0 },
];

function mockFind<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find((item) => item.id === id);
  if (!row) throw new Error('Record not found.');
  return row;
}

/* ---------- goods received ---------- */

export async function listGrns(): Promise<Grn[]> {
  if (USE_MOCK_API) return [...mockGrns];
  return (await api.get<ApiNote[]>(REGISTER)).map(toGrn);
}

export async function getGrn(id: string): Promise<Grn> {
  if (USE_MOCK_API) return { ...mockFind(mockGrns, id) };
  return toGrn(await api.get<ApiNote>(`${REGISTER}/${encodeURIComponent(id)}`));
}

export async function listOutstandingLines(poId: string): Promise<OutstandingLine[]> {
  if (!poId) return [];
  if (USE_MOCK_API) return [{ id: '1', name: 'Teak logs', ordered: 10, received: 0, unit: 'm3', inStock: true }];
  const rows = await api.get<ApiOrderLine[]>(`/procurement/purchase-orders/${encodeURIComponent(poId)}/lines`);
  return rows.map((row) => ({
    id: String(row.id),
    name: row.description ?? '',
    ordered: row.quantity ?? 0,
    received: row.receivedQty ?? 0,
    unit: row.unit ?? '',
    inStock: row.stockItemId !== null,
  }));
}

/** Saves the note and its lines, then posts it if asked. Returns the note's id. */
export async function createGrn(input: GrnInput): Promise<string> {
  if (USE_MOCK_API) {
    const id = String(mockGrns.length + 1);
    mockGrns.unshift({
      id,
      number: `GRN-2026-${id.padStart(3, '0')}`,
      poNumber: '',
      supplier: '',
      receivedDate: input.receivedDate,
      status: input.post ? 'Received' : 'Pending',
      reference: input.reference,
      notes: input.notes,
      quantity: input.lines.reduce((total, line) => total + line.received, 0),
      version: 0,
      items: [],
    });
    return id;
  }
  const note = await api.post<{ id: number; version: number }>(NOTES, {
    poId: Number(input.poId),
    receivedOn: input.receivedDate,
    deliveryRef: input.reference.trim(),
    notes: input.notes.trim(),
  });
  for (const line of input.lines) {
    await api.post(`${NOTES}/${note.id}/lines`, {
      poLineId: Number(line.poLineId),
      qtyReceived: line.received,
      qtyRejected: line.rejected,
      rejectReason: line.rejectReason.trim() || null,
    });
  }
  if (input.post) await api.post(`${NOTES}/${note.id}/post`, { version: note.version });
  return String(note.id);
}

export async function postGrn(grn: Grn): Promise<void> {
  if (USE_MOCK_API) {
    mockFind(mockGrns, grn.id).status = 'Received';
    return;
  }
  await api.post(`${NOTES}/${grn.id}/post`, { version: grn.version });
}

/* ---------- supplier payments ---------- */

export async function listPayments(): Promise<SupplierPayment[]> {
  if (USE_MOCK_API) return [...mockPayments];
  return (await api.get<ApiPayment[]>(PAYMENTS)).map(toPayment);
}

export async function getPayment(id: string): Promise<SupplierPayment> {
  if (USE_MOCK_API) return { ...mockFind(mockPayments, id) };
  return toPayment(await api.get<ApiPayment>(`${PAYMENTS}/${encodeURIComponent(id)}`));
}

export async function recordPayment(input: PaymentInput): Promise<string> {
  if (USE_MOCK_API) {
    const id = String(mockPayments.length + 1);
    mockPayments.unshift({
      id,
      number: `PAY-2026-${id.padStart(3, '0')}`,
      supplier: '',
      poNumber: '',
      date: input.date,
      method: input.method,
      amount: input.amount,
      status: input.status,
      reference: input.reference,
      notes: input.notes,
      version: 0,
    });
    return id;
  }
  const created = await api.post<ApiPayment>(PAYMENTS, {
    supplierId: Number(input.supplierId),
    poId: input.poId ? Number(input.poId) : null,
    paidOn: input.date,
    amount: input.amount,
    method: input.method,
    reference: input.reference.trim() || null,
    notes: input.notes.trim() || null,
    status: input.status === 'Paid' ? 'PAID' : 'PENDING',
  });
  return String(created.id);
}

export async function markPaymentPaid(payment: SupplierPayment): Promise<void> {
  if (USE_MOCK_API) {
    mockFind(mockPayments, payment.id).status = 'Paid';
    return;
  }
  await api.post(`${PAYMENTS}/${payment.id}/mark-paid`, { version: payment.version });
}
