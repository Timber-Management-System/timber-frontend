export type QuotationStatus =
  | "Sent"
  | "Approved"
  | "Pending"
  | "Expired"
  | "Converted"
  | "Draft";

export interface QuotationRecord {
  id: string;
  quoteNo: string;
  date: string;
  isoDate: string;
  customerId: string;
  customerName: string;
  validUntil: string;
  validUntilIso: string;
  discountPct: number;
  totalLkr: number;
  status: QuotationStatus;
  backendStatus: string;
  version: number;
  createdAt?: string;
}

export interface QuotationSummaryMetrics {
  totalQuotations: number;
  pendingApproval: number;
  approved: number;
  expired: number;
}

export type StockReservationStatus = "Reserved" | "Partial" | "Released";

export type SalesOrderProgressStatus =
  | "Draft"
  | "Confirmed"
  | "In Production"
  | "Ready"
  | "Dispatched"
  | "Delivered"
  | "Cancelled";

export interface SalesOrderLineDisplay {
  id?: string;
  product: string;
  speciesId?: number | null;
  speciesName: string;
  grade: string;
  speciesGrade: string;
  size: string;
  qtyM3: number;
  unitPriceLkr: number;
  totalLkr: number;
  dispatchedM3?: number;
  reservationId?: number | null;
}

export interface SalesOrderRecord {
  id: string;
  orderNo: string;
  date: string;
  createdTime: string;
  isoDate: string;
  expectedDate?: string;
  customerId: string;
  customerName: string;
  quotationId?: string;
  fromQuoteNo: string;
  totalLkr: number;
  stockStatus: StockReservationStatus;
  orderStatus: SalesOrderProgressStatus;
  backendStatus: string;
  cancelReason?: string;
  version: number;
  items?: SalesOrderLineDisplay[];
}
