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
  totalLkr: number;
  status: QuotationStatus;
}

export interface QuotationSummaryMetrics {
  totalQuotations: number;
  pendingApproval: number;
  approved: number;
  expired: number;
}