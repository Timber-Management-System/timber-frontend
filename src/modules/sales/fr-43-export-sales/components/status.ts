/** FR-43 Export Sales - badge tones, i18n keys, BR-12 checks, role alerts, and currency formatting. */
import type { BadgeTone } from '@/shared/components/ui/Badge';
import { ApiError } from '@/shared/lib/api-client';
import type { useT } from '@/web-requirements/wr-08-multi-language';

import type {
  DocumentStatus,
  ExportCurrency,
  ExportDocStatus,
  ExportDocType,
  ExportDocVerificationStatus,
  ExportDocument,
  ExportOrderStatus,
  ExportSaleItem,
} from '../types/export-sales.types';

export const ORDER_STATUS_TONE: Record<ExportOrderStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING_DOCS: 'warn',
  REVISION_REQUIRED: 'crit',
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

export const ITEM_DOC_TONE: Record<ExportDocStatus, BadgeTone> = {
  MISSING: 'crit',
  PENDING: 'warn',
  READY: 'ok',
};

export const DOC_VERIFICATION_TONE: Record<ExportDocVerificationStatus, BadgeTone> = {
  UNVERIFIED: 'neutral',
  VERIFIED: 'ok',
  DEFECTIVE: 'crit',
};

export const orderStatusKey = (status: ExportOrderStatus) => `exportSales.orderStatus.${status}`;
export const docStatusKey = (status: DocumentStatus) => `exportSales.docStatus.${status}`;
export const itemDocStatusKey = (status: ExportDocStatus) => `exportSales.itemDocStatus.${status}`;
export const docVerificationKey = (status: ExportDocVerificationStatus) => `exportSales.docVerification.${status}`;
export const docTypeKey = (type: ExportDocType) => `exportSales.docType.${type}`;

/** Drafts and orders pending export documents can still be edited; released/dispatched/cancelled orders are locked. */
export const isEditable = (status: ExportOrderStatus) => status === 'DRAFT' || status === 'PENDING_DOCS';

/** Orders submitted for document review can be released for dispatch (BR-12) or cancelled with a reason (BR-09). */
export const isDecidable = (status: ExportOrderStatus) => status === 'PENDING_DOCS';

/** Orders pending review or in revision can still be cancelled with an audit reason (BR-09). */
export const isCancellable = (status: ExportOrderStatus) => status === 'PENDING_DOCS' || status === 'REVISION_REQUIRED';

/** Orders cleared for BR-12 (DOCS_READY) can be marked as physically dispatched by Transport. */
export const isDispatchable = (status: ExportOrderStatus) => status === 'DOCS_READY';

/** Returns mandatory pre-dispatch documents (BR-12) that are not yet uploaded (READY). */
export function getBlockingDocuments(documents: ExportDocument[]): ExportDocument[] {
  return documents.filter((doc) => doc.requiredBeforeDispatch && doc.status !== 'READY');
}

/**
- Computes aggregate BR-12 document status from individual S-08.12 document rows.
- Uploading a file alone marks it READY/UNVERIFIED -> aggregate stays PENDING until approver verifies it.
 */
export function computeDocumentStatus(documents: ExportDocument[]): DocumentStatus {
  const required = documents.filter((doc) => doc.requiredBeforeDispatch);
  if (required.some((doc) => doc.status === 'MISSING')) return 'MISSING';
  if (
    required.some((doc) => doc.status === 'PENDING' || doc.verificationStatus !== 'VERIFIED') ||
    documents.some((doc) => doc.verificationStatus === 'DEFECTIVE')
  ) {
    return 'PENDING';
  }
  return 'APPROVED';
}

/** Formats currency values up to 2 decimal places (D-04), omitting .00 on whole numbers. */
export function formatMoney(value: number, currency: ExportCurrency): string {
  if (!Number.isFinite(value)) return '-';
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  const hasCents = !Number.isInteger(rounded);
  const formatted = rounded.toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

export interface RoleAlertData {
  tone: 'crit' | 'warn' | 'ok';
  status: ExportOrderStatus;
  items: ExportSaleItem[];
  text: string;
}

/** Computes the active role-targeted callout banner for Sales, Management, or Transport. */
export function getRoleAlert(
  items: ExportSaleItem[],
  permissions: { canEdit: boolean; canApprove: boolean; canDispatch: boolean },
  t: ReturnType<typeof useT>,
): RoleAlertData | null {
  const formatRefs = (list: ExportSaleItem[]) => {
    const shown = list
      .slice(0, 3)
      .map((i) => i.reference)
      .join(', ');
    return list.length > 3 ? `${shown} (+${list.length - 3})` : shown;
  };

  if (permissions.canEdit && !permissions.canApprove) {
    const pending = items.filter((i) => i.orderStatus === 'REVISION_REQUIRED');
    if (pending.length > 0) {
      return {
        tone: 'crit',
        status: 'REVISION_REQUIRED',
        items: pending,
        text: t('exportSales.alertSalesRevision', { refs: formatRefs(pending) }),
      };
    }
  }

  if (permissions.canApprove) {
    const pending = items.filter(
      (i) => i.orderStatus === 'PENDING_DOCS' && getBlockingDocuments(i.documents).length === 0,
    );
    if (pending.length > 0) {
      return {
        tone: 'warn',
        status: 'PENDING_DOCS',
        items: pending,
        text: t('exportSales.alertManagementPending', { refs: formatRefs(pending) }),
      };
    }
  }

  if (permissions.canDispatch) {
    const ready = items.filter((i) => i.orderStatus === 'DOCS_READY');
    if (ready.length > 0) {
      return {
        tone: 'ok',
        status: 'DOCS_READY',
        items: ready,
        text: t('exportSales.alertTransportReady', { refs: formatRefs(ready) }),
      };
    }
  }

  return null;
}

/** The server's reason when it refused an action (it repeats every check, e.g. BR-12 or a locked field), else the fallback. */
export function failureText(err: unknown, fallback: string): string {
  return err instanceof ApiError && err.serverMessage ? err.serverMessage : fallback;
}
