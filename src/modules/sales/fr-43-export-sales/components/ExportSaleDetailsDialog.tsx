'use client';

/**
 * FR-43 Export Sales - S-08.12 Export sale & documents review coordinator popup.
 *
 * Delegates rendering to focused sub-views:
 *   - details/OrderLifecycleBar      (4-stage progress strip)
 *   - details/ShipmentSummaryPanel   (2-column shipment summary)
 *   - details/DocumentChecklistPanel (preview triggers, verification checklist, scoped uploads)
 *   - DocumentPreviewDialog          (inline PDF / zoomable image / Office download preview)
 *   - details/RevisionRequestDialog  (targeted document + field revision checklist)
 */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  removeExportDocument,
  resubmitExportSaleRevision,
  transitionExportSaleStage,
  uploadExportDocument,
  verifyExportDocument,
} from '../api/export-sales.api';
import { validateExportSale } from '../schemas/export-sales.schema';
import type {
  ExportDocType,
  ExportDocumentVerificationInput,
  ExportSaleFormValues,
  ExportSaleItem,
} from '../types/export-sales.types';
import { DocumentChecklistPanel, type BusyDocState } from './details/DocumentChecklistPanel';
import { OrderLifecycleBar } from './details/OrderLifecycleBar';
import { RevisionRequestDialog } from './details/RevisionRequestDialog';
import { ShipmentSummaryPanel } from './details/ShipmentSummaryPanel';
import { DocumentPreviewDialog } from './DocumentPreviewDialog';
import styles from './ExportSalesPage.module.css';
import {
  ALLOWED_DOCUMENT_ACCEPT,
  ALLOWED_DOCUMENT_EXT,
  MAX_DOCUMENT_BYTES,
  canEditOrderDetails,
  getDefectiveDocuments,
  getMissingMandatoryDocs,
  getPendingRevisionDocs,
  getUnverifiedMandatoryDocs,
  isInRevision,
  isReadyForDispatchRelease,
  revisionFieldLabelKey,
} from './revision';

import { docTypeKey, failureText, isCancellable, isDecidable, isDispatchable } from './status';

const DOC_PREFIX: Record<ExportDocType, string> = {
  EXPORT_PERMIT: 'EP',
  COMMERCIAL_INVOICE: 'CI',
  PACKING_LIST: 'PL',
  PHYTOSANITARY: 'PHY',
  CERTIFICATE_OF_ORIGIN: 'CO',
  BILL_OF_LADING: 'BL',
};

function joinLabels(labels: string[], conjunction: string): string {
  if (labels.length <= 1) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} ${conjunction} ${labels[labels.length - 1]}`;
}

export function ExportSaleDetailsDialog({
  item,
  onClose,
  onUpdated,
  onEdit,
  onApprove,
  onReject,
  onDispatch,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onUpdated?: (updated: ExportSaleItem, message?: string) => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onDispatch?: () => void;
}) {
  const t = useT();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingDocTypeRef = useRef<ExportDocType | null>(null);
  const [busyDoc, setBusyDoc] = useState<BusyDocState>(null);
  const [previewDocType, setPreviewDocType] = useState<ExportDocType | null>(null);
  const [showRevisionDialog, setShowRevisionDialog] = useState(false);
  // Native <input type="file"> dispatches a bubbling `cancel` event when the picker is dismissed.
  // Stop it at the input so it does not bubble up to shared <Dialog>'s `onCancel` and close the popup.
  useEffect(() => {
    const input = fileInputRef.current;
    if (!input) return;
    const handlePickerCancel = (e: Event) => {
      e.stopPropagation();
      pendingDocTypeRef.current = null;
    };
    input.addEventListener('cancel', handlePickerCancel);
    return () => input.removeEventListener('cancel', handlePickerCancel);
  }, []);
  const [transitioning, setTransitioning] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [feedbackSeq, setFeedbackSeq] = useState(0);

  const detailsTopRef = useRef<HTMLDivElement>(null);
  function showError(message: string) {
    setUploadError(message);
    setErrorSeq((n) => n + 1);
  }
  useEffect(() => {
    if (uploadError || feedbackSeq > 0) {
      detailsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [uploadError, errorSeq, feedbackSeq]);

  const actionLockRef = useRef(false);
  const inRevision = isInRevision(item);
  const decidable = isDecidable(item.orderStatus);
  const cancellable = isCancellable(item.orderStatus);
  const dispatchable = isDispatchable(item.orderStatus);
  const isActionBusy = transitioning || busyDoc !== null;
  const hasEditPermission = Boolean(onEdit);
  const canEditOrder = Boolean(onEdit && canEditOrderDetails(item));
  const canUpload = Boolean(
    onUpdated &&
    hasEditPermission &&
    (item.orderStatus === 'DRAFT' ||
      item.orderStatus === 'PENDING_DOCS' ||
      (inRevision && (item.revisionRequest?.allowedDocTypes.length ?? 0) > 0)),
  );
  const canVerify = Boolean(onUpdated && onApprove && decidable);
  const readyForRelease = isReadyForDispatchRelease(item);
  const missingMandatory = getMissingMandatoryDocs(item.documents);
  const defectiveDocs = getDefectiveDocuments(item.documents);
  const unverifiedMandatory = getUnverifiedMandatoryDocs(item.documents);
  const pendingRevisionDocs = getPendingRevisionDocs(item);
  const missingList = joinLabels(
    missingMandatory.map((doc) => t(docTypeKey(doc.type)).toLowerCase()),
    t('exportSales.and'),
  );
  const defectiveList = joinLabels(
    defectiveDocs.map((doc) => t(docTypeKey(doc.type)).toLowerCase()),
    t('exportSales.and'),
  );
  const unverifiedList = joinLabels(
    unverifiedMandatory.map((doc) => t(docTypeKey(doc.type)).toLowerCase()),
    t('exportSales.and'),
  );
  const pendingRevisionList = joinLabels(
    pendingRevisionDocs.map((doc) => t(docTypeKey(doc.type)).toLowerCase()),
    t('exportSales.and'),
  );
  const previewDoc = previewDocType ? (item.documents.find((doc) => doc.type === previewDocType) ?? null) : null;
  const hasNestedDialog = Boolean(previewDoc || showRevisionDialog);

  function triggerUpload(docType: ExportDocType) {
    if (actionLockRef.current || isActionBusy) return;
    pendingDocTypeRef.current = docType;
    setUploadError(null);
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const docType = pendingDocTypeRef.current;
    pendingDocTypeRef.current = null;
    e.target.value = '';
    if (!file || !docType || !onUpdated || actionLockRef.current) return;

    if (!ALLOWED_DOCUMENT_EXT.test(file.name)) {
      showError(t('exportSales.validation.fileType'));
      return;
    }

    if (file.size > MAX_DOCUMENT_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      showError(t('exportSales.validation.fileTooLarge', { size: sizeMb }));
      return;
    }
    const match = item.reference.match(/(\d+)$/);
    const seq = match ? match[1].padStart(4, '0') : item.reference.replace(/[^A-Za-z0-9]/g, '');
    const docNumber = `${DOC_PREFIX[docType]}-${seq}`;
    const fileUrl = URL.createObjectURL(file);

    actionLockRef.current = true;
    setBusyDoc({ type: docType, action: 'upload' });
    setUploadError(null);
    try {
      const updated = await uploadExportDocument(
        item.id,
        docType,
        {
          number: docNumber,
          fileName: file.name,
          mimeType: file.type || undefined,
          fileUrl,
        },
        file,
      );
      onUpdated(updated);
    } catch (err) {
      URL.revokeObjectURL(fileUrl);
      showError(failureText(err, t('common.saveError')));
    } finally {
      actionLockRef.current = false;
      setBusyDoc(null);
    }
  }

  async function handleRemoveDocument(docType: ExportDocType) {
    if (!onUpdated || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyDoc({ type: docType, action: 'remove' });
    setUploadError(null);
    try {
      const updated = await removeExportDocument(item.id, docType);
      onUpdated(updated);
    } catch (err) {
      showError(failureText(err, t('common.saveError')));
    } finally {
      actionLockRef.current = false;
      setBusyDoc(null);
    }
  }
  async function handleVerifyDocument(docType: ExportDocType, input: ExportDocumentVerificationInput) {
    if (!onUpdated || actionLockRef.current) return;
    actionLockRef.current = true;
    setBusyDoc({ type: docType, action: 'verify' });
    setUploadError(null);
    try {
      const updated = await verifyExportDocument(item.id, docType, input);
      const msgKey =
        input.status === 'VERIFIED'
          ? 'exportSales.docVerifiedMsg'
          : input.status === 'DEFECTIVE'
            ? 'exportSales.docDefectiveMsg'
            : 'exportSales.docUnverifiedMsg';
      onUpdated(updated, t(msgKey, { doc: t(docTypeKey(docType)), ref: updated.reference }));
    } catch (err) {
      showError(failureText(err, t('common.saveError')));
    } finally {
      actionLockRef.current = false;
      setBusyDoc(null);
    }
  }
  async function handleSubmitOrder() {
    if (!onUpdated || actionLockRef.current) return;

    const formValues: ExportSaleFormValues = {
      orderDate: item.orderDate ? item.orderDate.slice(0, 10) : '',
      etd: item.etd ? item.etd.slice(0, 10) : '',
      customerName: item.customerName ?? '',
      destinationCountry: item.destinationCountry ?? '',
      incoterm: item.incoterm ?? '',
      container: item.container ?? '',
      speciesGrade: item.speciesGrade ?? '',
      currency: item.currency,
      volumeM3: item.volumeM3 === undefined ? '' : String(item.volumeM3),
      totalValue: item.totalValue === undefined ? '' : String(item.totalValue),
      note: item.note ?? '',
    };

    const found = validateExportSale(formValues, undefined, {
      originalOrderDate: item.orderDate?.slice(0, 10),
      isDraft: false,
    });

    if (Object.keys(found).length > 0) {
      showError(t('exportSales.submitIncomplete'));
      return;
    }

    actionLockRef.current = true;
    setTransitioning(true);
    setUploadError(null);
    try {
      const updated = await transitionExportSaleStage(item.id, 'PENDING_DOCS');
      setFeedbackSeq((n) => n + 1);
      onUpdated(updated, t('exportSales.submittedMsg', { ref: updated.reference }));
    } catch (err) {
      showError(failureText(err, t('common.saveError')));
    } finally {
      actionLockRef.current = false;
      setTransitioning(false);
    }
  }

  async function handleResubmitRevision() {
    if (!onUpdated || actionLockRef.current) return;
    if (pendingRevisionDocs.length > 0) {
      showError(t('exportSales.resubmitDocsPending', { docs: pendingRevisionList }));
      return;
    }

    actionLockRef.current = true;
    setTransitioning(true);
    setUploadError(null);
    try {
      const updated = await resubmitExportSaleRevision(item.id);
      setFeedbackSeq((n) => n + 1);
      onUpdated(updated, t('exportSales.revisionResubmittedMsg', { ref: updated.reference }));
    } catch (err) {
      showError(failureText(err, t('common.saveError')));
    } finally {
      actionLockRef.current = false;
      setTransitioning(false);
    }
  }
  const releaseDisabledTitle =
    missingMandatory.length > 0
      ? t('exportSales.br12ReleaseDisabled')
      : !readyForRelease
        ? t('exportSales.br12VerifyDisabled')
        : undefined;

  return (
    <>
      <Dialog
        open
        onClose={() => {
          if (!isActionBusy && !hasNestedDialog) onClose();
        }}
        dismissible={!isActionBusy}
        closeOnEscape={!hasNestedDialog}
        size="lg"
        bodyTone="sections"
        eyebrow={t('exportSales.eyebrow')}
        title={t('exportSales.viewTitleWithCustomer', {
          ref: item.reference,
          customer: item.customerName,
        })}
        closeLabel={t('common.close')}
        footerStart={
          <>
            <Button variant="ghost" onClick={onClose} disabled={isActionBusy}>
              {t('common.close')}
            </Button>
            {cancellable && onReject && (
              <Button variant="danger" onClick={onReject} disabled={isActionBusy}>
                {t('common.reject')}
              </Button>
            )}
          </>
        }
        footer={
          <>
            {canEditOrder && onEdit && (
              <Button variant="secondary" onClick={onEdit} disabled={isActionBusy}>
                {inRevision ? t('exportSales.editAllowedFields') : t('exportSales.editOrder')}
              </Button>
            )}
            {hasEditPermission && onUpdated && item.orderStatus === 'DRAFT' && (
              <Button onClick={() => void handleSubmitOrder()} loading={transitioning} disabled={busyDoc !== null}>
                {t('exportSales.submitOrder')}
              </Button>
            )}
            {hasEditPermission &&
              !onApprove &&
              item.orderStatus === 'PENDING_DOCS' &&
              missingMandatory.length === 0 &&
              defectiveDocs.length === 0 && (
                <Button onClick={onClose} disabled={isActionBusy}>
                  {t('exportSales.doneUploading')}
                </Button>
              )}
            {hasEditPermission && onUpdated && inRevision && (
              <Button onClick={() => void handleResubmitRevision()} loading={transitioning} disabled={busyDoc !== null}>
                {t('exportSales.resubmitRevision')}
              </Button>
            )}
            {canVerify && (
              <Button
                variant={defectiveDocs.length > 0 ? undefined : 'secondary'}
                onClick={() => setShowRevisionDialog(true)}
                disabled={isActionBusy}
              >
                {t('exportSales.requestRevision')}
              </Button>
            )}
            {decidable && onApprove && (
              <Button onClick={onApprove} disabled={!readyForRelease || isActionBusy} title={releaseDisabledTitle}>
                {t('exportSales.releaseForDispatch')}
              </Button>
            )}
            {dispatchable && onDispatch && (
              <Button onClick={onDispatch} disabled={isActionBusy}>
                {t('exportSales.markAsDispatched')}
              </Button>
            )}
          </>
        }
      >
        <div ref={detailsTopRef} className={styles.detailsBody}>
          {/* Hidden file input for inline BR-12 document upload */}
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_DOCUMENT_ACCEPT}
            className="sr-only"
            onChange={(e) => void handleFileSelected(e)}
          />

          <OrderLifecycleBar status={item.orderStatus} />

          {/* Targeted revision scope banner while orderStatus === 'REVISION_REQUIRED' */}
          {inRevision && item.revisionRequest && (
            <div className={styles.revisionBanner} role="region" aria-label={t('exportSales.revisionBannerTitle')}>
              <p className={styles.revisionBannerTitle}>{t('exportSales.revisionBannerTitle')}</p>
              <p className={styles.revisionBannerNote}>{item.revisionRequest.note}</p>

              <div className={styles.revisionScopeGrid}>
                {item.revisionRequest.allowedDocTypes.length > 0 && (
                  <div>
                    <span className={styles.revisionScopeLabel}>{t('exportSales.revisionBannerDocs')}</span>
                    <div className={styles.revisionChipList}>
                      {item.revisionRequest.allowedDocTypes.map((docType) => (
                        <span key={docType} className={styles.revisionChip}>
                          {t(docTypeKey(docType))}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {item.revisionRequest.allowedFields.length > 0 && (
                  <div>
                    <span className={styles.revisionScopeLabel}>{t('exportSales.revisionBannerFields')}</span>
                    <div className={styles.revisionChipList}>
                      {item.revisionRequest.allowedFields.map((field) => (
                        <span key={field} className={styles.revisionChip}>
                          {t(revisionFieldLabelKey(field))}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {pendingRevisionDocs.length > 0 && (
                <p className={styles.revisionPendingHint}>
                  {t('exportSales.revisionPendingDocsHint', { docs: pendingRevisionList })}
                </p>
              )}
            </div>
          )}

          {/* Revision handoff summary for Management after Sales resubmits */}
          {!inRevision && item.orderStatus === 'PENDING_DOCS' && item.lastRevisionSummary && (
            <Callout tone="ok">
              <strong>{t('exportSales.resubmittedBannerTitle')}</strong>
              {item.lastRevisionSummary.allowedDocTypes.length > 0 && (
                <div>
                  {t('exportSales.resubmittedBannerDocs')}{' '}
                  <strong>
                    {item.lastRevisionSummary.allowedDocTypes.map((docType) => t(docTypeKey(docType))).join(', ')}
                  </strong>
                </div>
              )}
              {item.lastRevisionSummary.allowedFields.length > 0 && (
                <div>
                  {t('exportSales.resubmittedBannerFields')}{' '}
                  <strong>
                    {item.lastRevisionSummary.allowedFields.map((field) => t(revisionFieldLabelKey(field))).join(', ')}
                  </strong>
                </div>
              )}
              <div>
                {t('exportSales.resubmittedBannerNote')} {item.lastRevisionSummary.note}
              </div>
            </Callout>
          )}

          {/* Dynamic BR-12 upload & verification status banners */}
          {!inRevision && item.orderStatus !== 'CANCELLED' && missingMandatory.length > 0 && (
            <Callout tone="crit">{t('exportSales.br12MissingSpecific', { docs: missingList })}</Callout>
          )}
          {!inRevision &&
            item.orderStatus !== 'CANCELLED' &&
            missingMandatory.length === 0 &&
            defectiveDocs.length > 0 && (
              <Callout tone="crit">{t('exportSales.br12DefectiveSpecific', { docs: defectiveList })}</Callout>
            )}
          {!inRevision &&
            item.orderStatus === 'PENDING_DOCS' &&
            missingMandatory.length === 0 &&
            defectiveDocs.length === 0 &&
            unverifiedMandatory.length > 0 && (
              <Callout tone="warn">
                {canVerify
                  ? t('exportSales.br12VerifyPrompt', { docs: unverifiedList })
                  : t('exportSales.br12AwaitingVerification')}
              </Callout>
            )}
          {readyForRelease && (
            <Callout tone="ok">
              {onApprove ? t('exportSales.br12ReadyForManagement') : t('exportSales.br12AwaitingManagement')}
            </Callout>
          )}
          {dispatchable && (
            <Callout tone="ok">
              {onDispatch ? t('exportSales.docsReadyForTransport') : t('exportSales.docsReadyAwaitingTransport')}
            </Callout>
          )}

          {uploadError && (
            <div role="alert">
              <Callout tone="crit">{uploadError}</Callout>
            </div>
          )}

          <ShipmentSummaryPanel item={item} />

          <DocumentChecklistPanel
            item={item}
            canUpload={canUpload}
            canVerify={canVerify}
            busyDoc={busyDoc}
            isActionBusy={isActionBusy}
            onPreview={(doc) => setPreviewDocType(doc.type)}
            onTriggerUpload={triggerUpload}
            onRemoveDocument={(docType) => void handleRemoveDocument(docType)}
            onVerifyDocument={canVerify ? handleVerifyDocument : undefined}
          />
        </div>
      </Dialog>

      {previewDoc && (
        <DocumentPreviewDialog
          saleId={item.id}
          orderRef={item.reference}
          doc={previewDoc}
          onClose={() => setPreviewDocType(null)}
        />
      )}

      {showRevisionDialog && (
        <RevisionRequestDialog
          item={item}
          onClose={() => setShowRevisionDialog(false)}
          onRequested={(updated) => {
            setShowRevisionDialog(false);
            setFeedbackSeq((n) => n + 1);
            onUpdated?.(updated, t('exportSales.revisionRequestedMsg', { ref: updated.reference }));
          }}
        />
      )}
    </>
  );
}
