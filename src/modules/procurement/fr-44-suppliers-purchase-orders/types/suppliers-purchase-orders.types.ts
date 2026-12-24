export type OrderStatus = 'Draft' | 'Pending' | 'Approved' | 'Completed' | 'Cancelled';

export type SupplierStatus = 'Pending' | 'Active' | 'Blocked';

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
