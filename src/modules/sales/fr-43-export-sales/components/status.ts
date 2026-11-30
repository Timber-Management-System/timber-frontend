/** FR-43 Export Sales - badge tones, i18n keys, and edit/decision rules. */
import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { DocumentStatus, ExportOrderStatus } from '../types/export-sales.types';

export const ORDER_STATUS_TONE: Record<ExportOrderStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING_DOCS: 'warn',
  DOCS_READY: 'ok',
  DISPATCHED: 'ok',
  DELIVERED: 'ok',
  CANCELLED: 'crit',
};

export const DOC_STATUS_TONE: Record<DocumentStatus, BadgeTone> = {
  MISSING: 'crit',
  PENDING: 'warn',
  APPROVED: 'ok',
};

export const orderStatusKey = (status: ExportOrderStatus) => `exportSales.orderStatus.${status}`;
export const docStatusKey = (status: DocumentStatus) => `exportSales.docStatus.${status}`;

/** Drafts and orders pending export documents can still be edited; approved/dispatched/cancelled orders are locked. */
export const isEditable = (status: ExportOrderStatus) => status === 'DRAFT' || status === 'PENDING_DOCS';

/** Orders submitted for document review can be approved (BR-12) or rejected/cancelled with a reason (BR-09). */
export const isDecidable = (status: ExportOrderStatus) => status === 'PENDING_DOCS';