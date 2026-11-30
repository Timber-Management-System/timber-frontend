/**
 * FR-43 Export Sales – TypeScript types.
 *
 * Fields match what an export sales DTO typically carries.
 * TODO: confirm exact field names with the backend team when the API contract
 * is published in docs/api/.
 */

export type ExportOrderStatus =
  | 'DRAFT'
  | 'PENDING_DOCS'
  | 'DOCS_READY'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'CANCELLED';

export type DocumentStatus = 'MISSING' | 'PENDING' | 'APPROVED';

/** One export sale order shown in the list. */
export interface ExportSaleItem {
  id: string;
  /** Human-readable order reference shown in mono font, e.g. EXP-001. */
  reference: string;
  customerName: string;
  destinationCountry: string;
  /** Volume of timber in m³. */
  volumeM3: number;
  /** Total value in LKR. */
  totalValueLkr: number;
  orderStatus: ExportOrderStatus;
  /** BR-12: export sales need valid export documents before dispatch. */
  documentStatus: DocumentStatus;
  orderDate: string; // ISO date
  dispatchDate: string | null; // ISO date or null if not yet dispatched
}

/** Payload sent when creating a new export sale order. */
export interface ExportSaleCreateInput {
  customerName: string;
  destinationCountry: string;
  volumeM3: number;
  totalValueLkr: number;
  orderDate: string;
}

