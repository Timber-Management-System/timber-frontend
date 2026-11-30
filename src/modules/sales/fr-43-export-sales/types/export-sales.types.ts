// /**
//  * FR-43 Export Sales – TypeScript types.
//  *
//  * Fields match what an export sales DTO typically carries.
//  * TODO: confirm exact field names with the backend team when the API contract
//  * is published in docs/api/.
//  */

// export type ExportOrderStatus =
//   | 'DRAFT'
//   | 'PENDING_DOCS'
//   | 'DOCS_READY'
//   | 'DISPATCHED'
//   | 'DELIVERED'
//   | 'CANCELLED';

// export type DocumentStatus = 'MISSING' | 'PENDING' | 'APPROVED';

// /** One export sale order shown in the list. */
// export interface ExportSaleItem {
//   id: string;
//   /** Human-readable order reference shown in mono font, e.g. EXP-001. */
//   reference: string;
//   customerName: string;
//   destinationCountry: string;
//   /** Volume of timber in m³. */
//   volumeM3: number;
//   /** Total value in LKR. */
//   totalValueLkr: number;
//   orderStatus: ExportOrderStatus;
//   /** BR-12: export sales need valid export documents before dispatch. */
//   documentStatus: DocumentStatus;
//   orderDate: string; // ISO date
//   dispatchDate: string | null; // ISO date or null if not yet dispatched
// }

// /** Payload sent when creating a new export sale order. */
// export interface ExportSaleCreateInput {
//   customerName: string;
//   destinationCountry: string;
//   volumeM3: number;
//   totalValueLkr: number;
//   orderDate: string;
// }



/**
 * FR-43 Export Sales - TypeScript types.
 *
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

export type ExportSaleDecision = 'APPROVED' | 'REJECTED';

/** One export sale order shown in the list. */
export interface ExportSaleItem {
  id: string;
  /** Human-readable order reference shown in mono font, e.g. EXP-001. */
  reference: string;
  orderDate: string; // YYYY-MM-DD (or ISO date)
  dispatchDate: string | null; // YYYY-MM-DD or null if not yet dispatched
  customerName: string;
  destinationCountry: string;
  /** Volume of timber in m³ (may be empty while saved as a draft). */
  volumeM3?: number;
  /** Total contract value in LKR (may be empty while saved as a draft). */
  totalValueLkr?: number;
  note?: string;
  orderStatus: ExportOrderStatus;
  /** BR-12: export sales need approved export documents before dispatch. */
  documentStatus: DocumentStatus;
  /** Audit note saved when approving export documents or cancelling/rejecting an order. */
  decisionReason?: string;
  updatedAt: string; // ISO timestamp
}

/** Raw string values held by ExportSaleFormDialog inputs. */
export interface ExportSaleFormValues {
  orderDate: string;
  customerName: string;
  destinationCountry: string;
  volumeM3: string;
  totalValueLkr: string;
  note: string;
}

/** Payload sent when creating or updating an export sale order. */
export interface ExportSaleInput {
  orderDate: string;
  customerName: string;
  destinationCountry: string;
  volumeM3?: number;
  totalValueLkr?: number;
  note?: string;
}