export type FilterTab = 'ALL' | 'UNPAID' | 'OVERDUE' | 'PAID';
export type ProductGroupBy = 'PRODUCT' | 'SPECIES';
export type TrendGroupBy = 'DAY' | 'MONTH' | 'YEAR';
export type PeriodFilter = 'THIS_MONTH' | 'LAST_3_MONTHS' | 'THIS_YEAR' | 'CUSTOM';
export type ViewState = 'ready' | 'loading' | 'empty' | 'error' | 'over-limit';

export interface SalesOverviewKpis {
  totalSalesFormatted: string; // Rs. 4.2M
  totalSalesRaw: number;
  quantitySoldM3: number; // 310 m³
  outstandingFormatted: string; // Rs. 1.8M
  outstandingRaw: number;
  overdueFormatted: string; // Rs. 0.6M
  overdueRaw: number;
}

export interface SalesTrendPoint {
  label: string; // Jan, Feb, Mar ...
  salesValue: number;
  volumeM3: number;
}

export interface TopCustomer {
  id: string;
  customerCode: string;
  name: string;
  salesAmount: number;
  salesFormatted: string;
  volumeM3?: number;
  sharePct?: number;
}

export interface ProductSalesRow {
  id: string;
  productName: string; // e.g. "Teak Dining Chair", "Mahogany Executive Desk"
  category: string; // "Chairs", "Furniture", "Tables", "Benches"
  species: string; // Teak, Mahogany, Jak
  grade: string; // A, B
  size: string; // Dimensions (e.g. 450×450×950 mm)
  quantityM3: number; // Unit quantity / volume
  salesAmount: number;
  avgPricePerM3: number;
  shareOfSalesPct: number;
}

export interface ReceivablesAgeingBucket {
  id: string;
  title: string; // Not yet due, 1–30 days, 31–60 days, 61–90 days, 90+ days
  amount: number;
  amountFormatted: string;
  invoiceCount: number;
  pctOfTotal: number;
  tone: 'normal' | 'warn' | 'crit';
}

export interface UnpaidInvoiceRow {
  id: string;
  customerName: string;
  customerCode: string;
  invoiceNo: string;
  species?: string; // Teak, Mahogany, Jak
  invoiceDate: string; // 02 Oct 2026
  dueDate: string; // 01 Nov 2026
  amount: number;
  paid: number;
  balance: number;
  daysOverdue: number | null; // null if not overdue (shows "—")
  status: 'Overdue' | 'Partly paid' | 'Unpaid' | 'Paid';
}

export interface CustomerTransaction {
  date: string;
  documentNo: string; // INV-2026-0214 or RCT-2026-0098
  debit: number | null;
  credit: number | null;
  balance: number;
}

export interface CustomerStatementData {
  customerCode: string;
  customerName: string;
  contact: string;
  paymentTerms: string;
  currency: string;
  creditLimit: number;
  outstanding: number;
  availableCredit: number;
  isOverLimit: boolean;
  overLimitAmount?: number;
  balanceAgeing: {
    notYetDue: number;
    days1_30: number;
    days31_60: number;
    days61_90: number;
    days90Plus: number;
  };
  transactions: CustomerTransaction[];
}

export interface CustomerPurchaseOrder {
  orderNo: string;
  date: string;
  species: string;
  product: string; // A · 2400×150×25
  quantityM3: number;
  value: number;
  invoiceNo: string;
  status: 'Overdue' | 'Paid' | 'Pending';
}

export interface CustomerPaymentReceipt {
  receiptNo: string;
  date: string;
  method: 'Bank transfer' | 'Cheque' | 'Cash';
  invoiceNo: string;
  amount: number;
  recordedBy: string;
}

export interface PaymentInstallment {
  invoiceNo: string;
  installmentNo: string; // "1 of 2", "2 of 2"
  dueDate: string;
  amount: number;
  paid: number;
  balance: number;
  status: string; // "Paid", "Overdue 12d"
}

export interface CustomerAccountDetail {
  customerCode: string;
  customerName: string;
  contact: string;
  paymentTerms: string;
  creditLimit: number;
  outstanding: number;
  availableCredit: number;
  overdue: number;
  isOverLimit: boolean;
  balanceAgeing: {
    notYetDue: number;
    days1_30: number;
    days31_60: number;
    days61_90: number;
    days90Plus: number;
  };
  purchases: CustomerPurchaseOrder[];
  payments: CustomerPaymentReceipt[];
  paymentSchedule: PaymentInstallment[];
  totals: {
    totalPurchases: number;
    totalPaid: number;
    balance: number;
  };
}

export interface SalesReportFilters {
  tab: FilterTab;
  searchQuery: string;
  dateFrom: string;
  dateTo: string;
  species: string;
}
