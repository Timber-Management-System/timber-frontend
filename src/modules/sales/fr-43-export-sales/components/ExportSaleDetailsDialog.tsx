'use client';

/**
 * FR-43 Export Sales - S-08.12 Export sale & documents review popup.
 *
 * Matches the PO wireframe layout inside the standard large Dialog:
 *   - 4-stage lifecycle progress strip (Draft -> Pending docs -> Docs ready -> Dispatched)
 *   - Dynamic BR-12 critical banner naming exact missing pre-dispatch documents
 *   - Left panel: 6-row Export documents checklist with inline Upload (for editable roles)
 *   - Right panel: Shipment summary card (Order, Incoterm, Currency, Volume, Container, ETD)
 *   - Footer: Close, Edit, Reject, and Release for dispatch (blocked until BR-12 passes)
 */
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { removeExportDocument, transitionExportSaleStage, uploadExportDocument } from '../api/export-sales.api';
import { validateExportSale } from '../schemas/export-sales.schema';
import type { ExportDocType, ExportSaleFormValues, ExportSaleItem } from '../types/export-sales.types';
import styles from './ExportSalesPage.module.css';
import {
  ITEM_DOC_TONE,
  ORDER_STATUS_TONE,
  docTypeKey,
  formatMoney,
  getBlockingDocuments,
  isDecidable,
  isEditable,
  itemDocStatusKey,
  orderStatusKey,
} from './status';

const DOC_PREFIX: Record<ExportDocType, string> = {
  EXPORT_PERMIT: 'EP',
  COMMERCIAL_INVOICE: 'CI',
  PACKING_LIST: 'PL',
  PHYTOSANITARY: 'PHY',
  CERTIFICATE_OF_ORIGIN: 'CO',
  BILL_OF_LADING: 'BL',
};
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB (D-10)
const ALLOWED_FILE_EXT = /\.(pdf|jpe?g|png)$/i;
const LIFECYCLE_STEPS = ['DRAFT', 'PENDING_DOCS', 'DOCS_READY', 'DISPATCHED'] as const;

function lifecycleIndex(status: ExportSaleItem['orderStatus']): number {
  if (status === 'DELIVERED') return 3;
  if (status === 'REVISION_REQUIRED') return 1;
  if (status === 'CANCELLED') return -1;
  return LIFECYCLE_STEPS.indexOf(status);
}

export function ExportSaleDetailsDialog({
  item,
  onClose,
  onUpdated,
  onEdit,
  onApprove,
  onReject,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onUpdated?: (updated: ExportSaleItem, message?: string) => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingDocTypeRef = useRef<ExportDocType | null>(null);
  const [busyDoc, setBusyDoc] = useState<{ type: ExportDocType; action: 'upload' | 'remove' } | null>(null);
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
  const detailsTopRef = useRef<HTMLDivElement>(null);
  function showError(message: string) {
    setUploadError(message);
    setErrorSeq((n) => n + 1);
  }
  useEffect(() => {
    if (uploadError) {
      detailsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [uploadError, errorSeq]);
  const actionLockRef = useRef(false);
  const decidable = isDecidable(item.orderStatus);
  const editable = isEditable(item.orderStatus);
  const isActionBusy = transitioning || busyDoc !== null;
  const canUpload = Boolean(onUpdated && onEdit && editable);
  const blockingDocs = getBlockingDocuments(item.documents);
  const br12Blocked = blockingDocs.length > 0 && item.orderStatus !== 'CANCELLED';
  const currentStage = lifecycleIndex(item.orderStatus);

  const missingNames = blockingDocs.map((doc) => t(docTypeKey(doc.type)).toLowerCase());
  const missingList =
    missingNames.length <= 1
      ? (missingNames[0] ?? '')
      : `${missingNames.slice(0, -1).join(', ')} ${t('exportSales.and')} ${missingNames[missingNames.length - 1]}`;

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

    if (!ALLOWED_FILE_EXT.test(file.name)) {
      showError(t('exportSales.validation.fileType'));
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      showError(t('exportSales.validation.fileTooLarge', { size: sizeMb }));
      return;
    }
    const digits = item.reference.replace(/\D/g, '');
    const seq = digits ? digits.padStart(4, '0') : item.reference.replace(/[^A-Za-z0-9]/g, '');
    const docNumber = `${DOC_PREFIX[docType]}-${seq}`;

    actionLockRef.current = true;
    setBusyDoc({ type: docType, action: 'upload' });
    setUploadError(null);
    try {
      const updated = await uploadExportDocument(item.id, docType, {
        number: docNumber,
        fileName: file.name,
      });
      onUpdated(updated);
    } catch {
      showError(t('common.saveError'));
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
    } catch {
      showError(t('common.saveError'));
    } finally {
      actionLockRef.current = false;
      setBusyDoc(null);
    }
  }

  async function handleStageTransition(target: 'DRAFT' | 'PENDING_DOCS') {
    if (!onUpdated || actionLockRef.current) return;

    if (target === 'PENDING_DOCS') {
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
    }

    actionLockRef.current = true;
    setTransitioning(true);
    setUploadError(null);
    try {
      const updated = await transitionExportSaleStage(item.id, target);
      const msgKey = target === 'PENDING_DOCS' ? 'exportSales.submittedMsg' : 'exportSales.returnedToDraftMsg';
      onUpdated(updated, t(msgKey, { ref: updated.reference }));
    } catch {
      showError(t('common.saveError'));
    } finally {
      actionLockRef.current = false;
      setTransitioning(false);
    }
  }

  const shipmentRows: [string, string, ReactNode][] = [
    [
      'salesOrder',
      t('exportSales.field.salesOrder'),
      <span key="so" className={styles.mono}>
        {item.salesOrderRef}
      </span>,
    ],
    ['incoterm', t('exportSales.field.incoterm'), item.incoterm || '—'],
    ['currency', t('exportSales.field.currency'), item.currency],
    [
      'volume',
      t('exportSales.field.volume'),
      item.volumeM3 !== undefined
        ? `${item.volumeM3.toFixed(2)} m³ ${item.speciesGrade}`.trim()
        : item.speciesGrade || '—',
    ],
    [
      'contractValue',
      t('exportSales.field.contractValue'),
      item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : '—',
    ],
    ['container', t('exportSales.field.container'), item.container || '—'],
    ['etd', t('exportSales.field.etd'), item.etd ? formatDate(item.etd, locale) : '—'],
    ['orderDate', t('exportSales.field.orderDate'), item.orderDate ? formatDate(item.orderDate, locale) : '—'],
    [
      'dispatchDate',
      t('exportSales.field.dispatchDate'),
      item.dispatchDate ? formatDate(item.dispatchDate, locale) : '—',
    ],
    [
      'orderStatus',
      t('exportSales.field.orderStatus'),
      <Badge key="orderStatus" tone={ORDER_STATUS_TONE[item.orderStatus]}>
        {t(orderStatusKey(item.orderStatus))}
      </Badge>,
    ],
    ['updatedAt', t('exportSales.field.updatedAt'), formatDate(item.updatedAt, locale)],
  ];

  if (item.note) shipmentRows.push(['note', t('exportSales.field.note'), item.note]);
  if (item.decisionReason) {
    shipmentRows.push(['decisionReason', t('exportSales.field.decisionReason'), item.decisionReason]);
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!isActionBusy) onClose();
      }}
      dismissible={!isActionBusy}
      size="lg"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.viewTitleWithCustomer', {
        ref: item.reference,
        customer: item.customerName,
      })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={isActionBusy}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          {editable && onEdit && (
            <Button variant="secondary" onClick={onEdit} disabled={isActionBusy}>
              {t('common.edit')}
            </Button>
          )}
          {canUpload && item.orderStatus === 'PENDING_DOCS' && (
            <Button
              variant="secondary"
              onClick={() => void handleStageTransition('DRAFT')}
              loading={transitioning}
              disabled={busyDoc !== null}
            >
              {t('exportSales.returnToDraft')}
            </Button>
          )}
          {canUpload && item.orderStatus === 'DRAFT' && (
            <Button
              onClick={() => void handleStageTransition('PENDING_DOCS')}
              loading={transitioning}
              disabled={busyDoc !== null}
            >
              {t('exportSales.submitOrder')}
            </Button>
          )}
          {decidable && onReject && (
            <Button variant="danger" onClick={onReject} disabled={isActionBusy}>
              {t('common.reject')}
            </Button>
          )}
          {decidable && onApprove && (
            <Button
              onClick={onApprove}
              disabled={br12Blocked || isActionBusy}
              title={br12Blocked ? t('exportSales.br12ReleaseDisabled') : undefined}
            >
              {t('exportSales.releaseForDispatch')}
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
          accept=".pdf,.png,.jpg,.jpeg"
          className="sr-only"
          onChange={(e) => void handleFileSelected(e)}
        />
        {/* Compact 4-stage consignment lifecycle bar */}
        {currentStage >= 0 && (
          <ol className={styles.lifecycle} aria-label={t('exportSales.lifecycleAria')}>
            {LIFECYCLE_STEPS.map((stage, idx) => {
              const stateClass =
                idx < currentStage
                  ? styles.stageDone
                  : idx === currentStage
                    ? styles.stageCurrent
                    : styles.stageUpcoming;
              return (
                <li key={stage} className={`${styles.stageItem} ${stateClass}`}>
                  <span className={styles.stageDot} aria-hidden="true">
                    {idx < currentStage ? '✓' : idx + 1}
                  </span>
                  <span>{t(orderStatusKey(stage))}</span>
                </li>
              );
            })}
          </ol>
        )}
        {/* S-08.12 dynamic BR-12 critical blocker banner */}
        {br12Blocked && <Callout tone="crit">{t('exportSales.br12MissingSpecific', { docs: missingList })}</Callout>}
        {!br12Blocked && item.orderStatus === 'PENDING_DOCS' && (
          <Callout tone="ok">
            {onApprove ? t('exportSales.br12ReadyForManagement') : t('exportSales.br12AwaitingManagement')}
          </Callout>
        )}
        {uploadError && (
          <div role="alert">
            <Callout tone="crit">{uploadError}</Callout>
          </div>
        )}
        {/*Stacked full-width Shipment summary (2-col grid) above Export documents table */}
        <section className={styles.panelCard} aria-labelledby="shipment-summary-heading">
          <h3 id="shipment-summary-heading" className={styles.panelHeading}>
            {t('exportSales.shipmentHeading')}
          </h3>

          <dl className={styles.shipmentGrid}>
            {shipmentRows.map(([key, label, value]) => (
              <div
                key={key}
                className={key === 'note' || key === 'decisionReason' ? styles.shipmentFullRow : undefined}
              >
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={styles.panelCard} aria-labelledby="export-docs-heading">
          <h3 id="export-docs-heading" className={styles.panelHeading}>
            {t('exportSales.documentsHeading')}
          </h3>
          <div className={styles.tableWrap}>
            <table className={styles.docTable}>
              <thead>
                <tr>
                  <th scope="col">{t('exportSales.docCol.document')}</th>
                  <th scope="col">{t('exportSales.docCol.number')}</th>
                  <th scope="col">{t('exportSales.docCol.issuedBy')}</th>
                  <th scope="col">{t('exportSales.docCol.file')}</th>
                  <th scope="col">{t('exportSales.docCol.status')}</th>
                </tr>
              </thead>
              <tbody>
                {item.documents.map((doc) => {
                  const isUploading = busyDoc?.type === doc.type && busyDoc.action === 'upload';
                  const isRemoving = busyDoc?.type === doc.type && busyDoc.action === 'remove';
                  return (
                    <tr key={doc.type}>
                      <td className={styles.docName}>{t(docTypeKey(doc.type))}</td>
                      <td className={styles.mono}>{doc.number ?? '—'}</td>
                      <td>{doc.issuedBy}</td>
                      <td>
                        {doc.fileName ? (
                          <div className={styles.fileCell}>
                            <span className={styles.filePill} title={doc.fileName}>
                              {doc.fileName}
                            </span>
                            {canUpload && (
                              <span className={styles.fileActions}>
                                <button
                                  type="button"
                                  className={styles.uploadLink}
                                  onClick={() => triggerUpload(doc.type)}
                                  disabled={isActionBusy}
                                >
                                  {isUploading ? t('exportSales.uploading') : t('exportSales.replace')}
                                </button>
                                <button
                                  type="button"
                                  className={styles.removeLink}
                                  onClick={() => void handleRemoveDocument(doc.type)}
                                  disabled={isActionBusy}
                                >
                                  {isRemoving ? t('exportSales.removing') : t('exportSales.remove')}
                                </button>
                              </span>
                            )}
                          </div>
                        ) : doc.afterLoading ? (
                          <span className={styles.muted}>{t('exportSales.afterLoading')}</span>
                        ) : canUpload ? (
                          <button
                            type="button"
                            className={styles.uploadLink}
                            onClick={() => triggerUpload(doc.type)}
                            disabled={isActionBusy}
                          >
                            {isUploading ? t('exportSales.uploading') : t('exportSales.upload')}
                          </button>
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Dialog>
  );
}
