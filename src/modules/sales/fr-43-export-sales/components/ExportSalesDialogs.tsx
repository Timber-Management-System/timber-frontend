'use client';

/** FR-43 Export Sales - modal dialogs orchestrator extracted from ExportSalesPage. */
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type {
  ExportSaleDecision,
  ExportSaleDispatchInput,
  ExportSaleItem,
} from '../types/export-sales.types';
import { DispatchReleaseDialog } from './details/DispatchReleaseDialog';
import { MarkDispatchedDialog } from './details/MarkDispatchedDialog';
import { ExportSaleDetailsDialog } from './ExportSaleDetailsDialog';
import { ExportSaleFormDialog } from './ExportSaleFormDialog';

export type ExportSalesPopup =
  | { kind: 'create' }
  | { kind: 'view'; itemId: string }
  | { kind: 'edit'; itemId: string }
  | { kind: 'approve'; itemId: string }
  | { kind: 'reject'; itemId: string }
  | { kind: 'dispatch'; itemId: string }
  | null;

interface ExportSalesDialogsProps {
  popup: ExportSalesPopup;
  activeItem: ExportSaleItem | null;
  viewedItem: ExportSaleItem | null;
  canEdit: boolean;
  canApprove: boolean;
  canDispatch: boolean;
  onClose: () => void;
  onOpen: (next: ExportSalesPopup) => void;
  onSaved: (item: ExportSaleItem, text: string) => void;
  onFormSaved: (
    item: ExportSaleItem,
    meta: { created: boolean; draft: boolean; submittedDraft: boolean },
  ) => void;
  onDecide: (item: ExportSaleItem, decision: ExportSaleDecision, reason: string) => Promise<void>;
  onMarkDispatched: (item: ExportSaleItem, input: ExportSaleDispatchInput) => Promise<void>;
}

export function ExportSalesDialogs({
  popup,
  activeItem,
  viewedItem,
  canEdit,
  canApprove,
  canDispatch,
  onClose,
  onOpen,
  onSaved,
  onFormSaved,
  onDecide,
  onMarkDispatched,
}: ExportSalesDialogsProps) {
  const t = useT();

  return (
    <>
      {(popup?.kind === 'create' || (popup?.kind === 'edit' && activeItem)) && (
        <ExportSaleFormDialog
          item={popup.kind === 'edit' ? (activeItem ?? undefined) : undefined}
          onClose={onClose}
          onSaved={onFormSaved}
        />
      )}
      {viewedItem && (
        <ExportSaleDetailsDialog
          item={viewedItem}
          onClose={onClose}
          onUpdated={
            canEdit || canApprove
              ? (updated, msg) => onSaved(updated, msg ?? t('exportSales.docUploadedMsg', { ref: updated.reference }))
              : undefined
          }
          onEdit={canEdit ? () => onOpen({ kind: 'edit', itemId: viewedItem.id }) : undefined}
          onApprove={canApprove ? () => onOpen({ kind: 'approve', itemId: viewedItem.id }) : undefined}
          onReject={canApprove ? () => onOpen({ kind: 'reject', itemId: viewedItem.id }) : undefined}
          onDispatch={canDispatch ? () => onOpen({ kind: 'dispatch', itemId: viewedItem.id }) : undefined}
        />
      )}
      {popup?.kind === 'approve' && activeItem && (
        <DispatchReleaseDialog
          item={activeItem}
          onClose={onClose}
          onConfirm={(reason) => onDecide(activeItem, 'APPROVED', reason)}
        />
      )}
      {popup?.kind === 'dispatch' && activeItem && (
        <MarkDispatchedDialog
          item={activeItem}
          onClose={onClose}
          onConfirm={(input) => onMarkDispatched(activeItem, input)}
        />
      )}
      {popup?.kind === 'reject' && activeItem && (
        <ConfirmDialog
          open
          onClose={onClose}
          title={t('exportSales.rejectTitle', { ref: activeItem.reference })}
          description={t('exportSales.rejectText')}
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => onDecide(activeItem, 'REJECTED', reason)}
        />
      )}
    </>
  );
}