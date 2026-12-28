export type OrderStatus = 'Draft' | 'Pending' | 'Approved' | 'Completed' | 'Cancelled';

export type SupplierStatus = 'Pending' | 'Active' | 'Blocked';

/** The category codes the database accepts for a supplier. */
export const SUPPLIER_CATEGORIES: { value: string; label: string }[] = [
  { value: 'LOGS', label: 'Logs / timber' },
  { value: 'CONSUMABLES', label: 'Consumables' },
  { value: 'SPARES', label: 'Spare parts' },
  { value: 'SERVICES', label: 'Services' },
  { value: 'TRANSPORT', label: 'Transport' },
];

export const supplierCategoryLabel = (value: string): string =>
  SUPPLIER_CATEGORIES.find((item) => item.value === value)?.label ?? value;

export interface Supplier {
  /** Database id, used in links. */
  id: string;
  /** Business code such as SUP-2026-000001. */
  code: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  status: SupplierStatus;
  version: number;
}

export interface SupplierInput {
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
}

export interface PurchaseOrderItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface PurchaseOrder {
  id: string;
  /** PO number shown to people. */
  number: string;
  supplierId: string;
  supplier: string;
  orderDate: string;
  expectedDate: string;
  amount: number;
  status: OrderStatus;
  version: number;
}

export interface PurchaseOrderInput {
  supplierId: string;
  orderDate: string;
  expectedDate: string;
  items: { productName: string; quantity: number; unitPrice: number; stockItemId?: number }[];
}
