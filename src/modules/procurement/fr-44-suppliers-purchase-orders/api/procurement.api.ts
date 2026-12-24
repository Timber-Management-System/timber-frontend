/**
 * FR-44 data access: suppliers and purchase orders.
 *
 * With a backend these are /procurement/suppliers and /procurement/purchase-orders. In mock mode the
 * records below live in memory, so the screens still work until the page is reloaded.
 */

import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type {
  OrderStatus,
  PurchaseOrder,
  PurchaseOrderInput,
  PurchaseOrderItem,
  Supplier,
  SupplierInput,
  SupplierStatus,
} from '../types/suppliers-purchase-orders.types';

const SUPPLIERS = '/procurement/suppliers';
const ORDERS = '/procurement/purchase-orders';

interface ApiSupplier {
  id: number;
  supplierCode: string;
  name: string | null;
  category: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: 'PENDING' | 'APPROVED' | 'BLOCKED';
  version: number;
}

interface ApiOrder {
  id: number;
  poNo: string;
  supplierId: number;
  orderDate: string | null;
  expectedDate: string | null;
  totalLkr: number | null;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'COMPLETED' | 'CANCELLED';
  version: number;
}

interface ApiOrderLine {
  id: number;
  description: string | null;
  quantity: number | null;
  unitPrice: number | null;
}

const SUPPLIER_STATUS: Record<ApiSupplier['status'], SupplierStatus> = {
  PENDING: 'Pending',
  APPROVED: 'Active',
  BLOCKED: 'Blocked',
};

const ORDER_STATUS: Record<ApiOrder['status'], OrderStatus> = {
  DRAFT: 'Draft',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const toSupplier = (row: ApiSupplier): Supplier => ({
  id: String(row.id),
  code: row.supplierCode,
  name: row.name ?? row.supplierCode,
  category: row.category ?? '',
  contactPerson: row.contactName ?? '',
  phone: row.phone ?? '',
  email: row.email ?? '',
  address: row.address ?? '',
  status: SUPPLIER_STATUS[row.status],
  version: row.version,
});

const toOrder = (row: ApiOrder, names: Map<string, string>): PurchaseOrder => ({
  id: String(row.id),
  number: row.poNo,
  supplierId: String(row.supplierId),
  supplier: names.get(String(row.supplierId)) ?? '',
  orderDate: row.orderDate ?? '',
  expectedDate: row.expectedDate ?? '',
  amount: row.totalLkr ?? 0,
  status: ORDER_STATUS[row.status],
  version: row.version,
});

const supplierBody = (input: SupplierInput) => ({
  name: input.name.trim(),
  category: input.category,
  contactName: input.contactPerson.trim(),
  phone: input.phone.trim(),
  email: input.email.trim(),
  address: input.address.trim(),
});

/* ---------- mock records ---------- */

const mockSuppliers: Supplier[] = [
  { id: '1', code: 'SUP-001', name: 'Lanka Timber Suppliers', category: 'Timber', contactPerson: 'Nimal Perera', phone: '071 234 5678', email: 'info@lankatimber.lk', address: '', status: 'Active', version: 0 },
  { id: '2', code: 'SUP-002', name: 'Green Wood Industries', category: 'Timber', contactPerson: 'Kamal Silva', phone: '077 345 6789', email: 'sales@greenwood.lk', address: '', status: 'Active', version: 0 },
  { id: '3', code: 'SUP-003', name: 'Forest Products Lanka', category: 'Raw Materials', contactPerson: 'Sunil Fernando', phone: '076 456 7890', email: 'contact@forestproducts.lk', address: '', status: 'Pending', version: 0 },
  { id: '4', code: 'SUP-004', name: 'ABC Hardware', category: 'Hardware', contactPerson: 'Ruwan Jayasinghe', phone: '075 567 8901', email: 'abc@hardware.lk', address: '', status: 'Blocked', version: 0 },
];

const mockOrders: PurchaseOrder[] = [
  { id: '1', number: 'PO-2026-001', supplierId: '1', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-25', expectedDate: '2026-12-05', amount: 185000, status: 'Pending', version: 0 },
  { id: '2', number: 'PO-2026-002', supplierId: '2', supplier: 'Green Wood Industries', orderDate: '2026-11-24', expectedDate: '2026-12-02', amount: 245000, status: 'Approved', version: 0 },
  { id: '3', number: 'PO-2026-003', supplierId: '1', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-22', expectedDate: '2026-11-28', amount: 97500, status: 'Completed', version: 0 },
];

const mockLines = new Map<string, PurchaseOrderItem[]>(
  mockOrders.map((order) => [
    order.id,
    [{ id: '1', productName: 'Teak logs', quantity: 1, unitPrice: order.amount, amount: order.amount }],
  ]),
);

function mockFind<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find((item) => item.id === id);
  if (!row) throw new Error('Record not found.');
  return row;
}

/* ---------- suppliers ---------- */

export async function listSuppliers(): Promise<Supplier[]> {
  if (USE_MOCK_API) return [...mockSuppliers];
  return (await api.list<ApiSupplier>(SUPPLIERS)).map(toSupplier);
}

export async function getSupplier(id: string): Promise<Supplier> {
  if (USE_MOCK_API) return mockFind(mockSuppliers, id);
  return toSupplier(await api.get<ApiSupplier>(`${SUPPLIERS}/${encodeURIComponent(id)}`));
}

export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  if (USE_MOCK_API) {
    const id = String(mockSuppliers.length + 1);
    const supplier: Supplier = { ...input, id, code: `SUP-${id.padStart(3, '0')}`, status: 'Pending', version: 0 };
    mockSuppliers.push(supplier);
    return supplier;
  }
  return toSupplier(await api.post<ApiSupplier>(SUPPLIERS, supplierBody(input)));
}

export async function updateSupplier(supplier: Supplier, input: SupplierInput): Promise<Supplier> {
  if (USE_MOCK_API) return Object.assign(mockFind(mockSuppliers, supplier.id), input);
  return toSupplier(
    await api.put<ApiSupplier>(`${SUPPLIERS}/${supplier.id}`, { ...supplierBody(input), version: supplier.version }),
  );
}

export async function approveSupplier(supplier: Supplier): Promise<Supplier> {
  if (USE_MOCK_API) return { ...Object.assign(mockFind(mockSuppliers, supplier.id), { status: 'Active' }) };
  return toSupplier(await api.post<ApiSupplier>(`${SUPPLIERS}/${supplier.id}/approve`, { version: supplier.version }));
}

export async function blockSupplier(supplier: Supplier, reason: string): Promise<Supplier> {
  if (USE_MOCK_API) return { ...Object.assign(mockFind(mockSuppliers, supplier.id), { status: 'Blocked' }) };
  return toSupplier(
    await api.post<ApiSupplier>(`${SUPPLIERS}/${supplier.id}/block`, { version: supplier.version, reason }),
  );
}

/* ---------- purchase orders ---------- */

export async function listPurchaseOrders(): Promise<PurchaseOrder[]> {
  if (USE_MOCK_API) return [...mockOrders];
  const [orders, suppliers] = await Promise.all([api.list<ApiOrder>(ORDERS), listSuppliers()]);
  const names = new Map(suppliers.map((s) => [s.id, s.name]));
  return orders.map((order) => toOrder(order, names));
}

export async function getPurchaseOrder(
  id: string,
): Promise<{ order: PurchaseOrder; supplier: Supplier; items: PurchaseOrderItem[] }> {
  if (USE_MOCK_API) {
    const order = mockFind(mockOrders, id);
    return { order: { ...order }, supplier: mockFind(mockSuppliers, order.supplierId), items: mockLines.get(id) ?? [] };
  }
  const path = `${ORDERS}/${encodeURIComponent(id)}`;
  const [row, lines] = await Promise.all([api.get<ApiOrder>(path), api.get<ApiOrderLine[]>(`${path}/lines`)]);
  const supplier = await getSupplier(String(row.supplierId));
  return {
    order: toOrder(row, new Map([[supplier.id, supplier.name]])),
    supplier,
    items: lines.map((line) => ({
      id: String(line.id),
      productName: line.description ?? '',
      quantity: line.quantity ?? 0,
      unitPrice: line.unitPrice ?? 0,
      amount: (line.quantity ?? 0) * (line.unitPrice ?? 0),
    })),
  };
}

/** Saves a draft order with its lines and returns its id. The server adds up the total. */
export async function createOrder(input: PurchaseOrderInput): Promise<string> {
  if (USE_MOCK_API) {
    const id = String(mockOrders.length + 1);
    const items = input.items.map((item, index) => ({ ...item, id: String(index + 1), amount: item.quantity * item.unitPrice }));
    mockOrders.unshift({
      id,
      number: `PO-2026-${id.padStart(3, '0')}`,
      supplierId: input.supplierId,
      supplier: mockFind(mockSuppliers, input.supplierId).name,
      orderDate: input.orderDate,
      expectedDate: input.expectedDate,
      amount: items.reduce((total, item) => total + item.amount, 0),
      status: 'Draft',
      version: 0,
    });
    mockLines.set(id, items);
    return id;
  }
  const order = await api.post<ApiOrder>(ORDERS, {
    supplierId: Number(input.supplierId),
    orderDate: input.orderDate,
    expectedDate: input.expectedDate || null,
  });
  // One at a time, so the server's running total is never written by two requests at once.
  for (const item of input.items) {
    await api.post(`${ORDERS}/${order.id}/lines`, {
      description: item.productName.trim(),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      stockItemId: item.stockItemId ?? null,
      unit: item.stockItemId ? 'm3' : null,
    });
  }
  return String(order.id);
}

export type OrderAction = 'submit' | 'approve' | 'cancel';

export async function changeOrderStatus(order: PurchaseOrder, action: OrderAction, reason?: string): Promise<void> {
  if (USE_MOCK_API) {
    const next: Record<OrderAction, OrderStatus> = { submit: 'Pending', approve: 'Approved', cancel: 'Cancelled' };
    mockFind(mockOrders, order.id).status = next[action];
    return;
  }
  await api.post(`${ORDERS}/${order.id}/${action}`, { version: order.version, reason });
}
