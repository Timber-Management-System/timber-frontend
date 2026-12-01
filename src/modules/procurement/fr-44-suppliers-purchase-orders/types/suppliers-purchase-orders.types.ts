export type OrderStatus =
  | 'Pending'
  | 'Approved'
  | 'Completed'
  | 'Cancelled';

export interface Supplier {
  id: string;
  name: string;
  category: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  status: 'Active' | 'Inactive';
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
  supplier: string;
  orderDate: string;
  expectedDate: string;
  amount: number;
  status: OrderStatus;
  itemCount: number;
  items?: PurchaseOrderItem[];
}
