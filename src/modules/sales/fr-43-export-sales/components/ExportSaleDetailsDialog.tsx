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
import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { removeExportDocument, uploadExportDocument } from '../api/export-sales.api';
import type { ExportDocType, ExportSaleItem } from '../types/export-sales.types';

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
  onUpdated?: (updated: ExportSaleItem) => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeDocType, setActiveDocType] = useState<ExportDocType | null>(null);
  const [busyDocType, setBusyDocType] = useState<ExportDocType | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const decidable = isDecidable(item.orderStatus);
  const editable = isEditable(item.orderStatus);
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
    setActiveDocType(docType);
    setUploadError(null);
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeDocType || !onUpdated) return;

    if (!ALLOWED_FILE_EXT.test(file.name)) {
      setUploadError(t('exportSales.validation.fileType'));
      setActiveDocType(null);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setUploadError(t('exportSales.validation.fileTooLarge', { size: sizeMb }));
      setActiveDocType(null);
      return;
    }

    const seq = item.reference.replace(/\D/g, '').padStart(4, '0');
    const docNumber = `${DOC_PREFIX[activeDocType]}-${seq}`;

    setBusyDocType(activeDocType);
    setUploadError(null);
    try {
      const updated = await uploadExportDocument(item.id, activeDocType, {
        number: docNumber,
        fileName: file.name,
      });
      onUpdated(updated);
    } catch {
      setUploadError(t('common.saveError'));
    } finally {
      setBusyDocType(null);
      setActiveDocType(null);
    }
  }
  async function handleRemoveDocument(docType: ExportDocType) {
    if (!onUpdated) return;
    setBusyDocType(docType);
    setUploadError(null);
    try {
      const updated = await removeExportDocument(item.id, docType);
      onUpdated(updated);
    } catch {
      setUploadError(t('common.saveError'));
    } finally {
      setBusyDocType(null);
    }
  }
  const shipmentRows: [string, ReactNode][] = [
    [
      t('exportSales.field.salesOrder'),
      <span key="so" className={styles.mono}>
        {item.salesOrderRef}
      </span>,
    ],
    [t('exportSales.field.incoterm'), item.incoterm || '—'],
    [t('exportSales.field.currency'), item.currency],
    [
      t('exportSales.field.volume'),
      item.volumeM3 !== undefined
        ? `${item.volumeM3.toFixed(2)} m³ ${item.speciesGrade}`.trim()
        : item.speciesGrade || '—',
    ],
    [
      t('exportSales.field.contractValue'),
      item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : '—',
    ],
    [t('exportSales.field.container'), item.container || '—'],
    [t('exportSales.field.etd'), item.etd ? formatDate(item.etd, locale) : '—'],
    [t('exportSales.field.orderDate'), item.orderDate ? formatDate(item.orderDate, locale) : '—'],
    [t('exportSales.field.dispatchDate'), item.dispatchDate ? formatDate(item.dispatchDate, locale) : '—'],
    [
      t('exportSales.field.orderStatus'),
      <Badge key="orderStatus" tone={ORDER_STATUS_TONE[item.orderStatus]}>
        {t(orderStatusKey(item.orderStatus))}
      </Badge>,
    ],
    [t('exportSales.field.updatedAt'), formatDate(item.updatedAt, locale)],
  ];

  if (item.note) shipmentRows.push([t('exportSales.field.note'), item.note]);
  if (item.decisionReason) {
    shipmentRows.push([t('exportSales.field.decisionReason'), item.decisionReason]);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.viewTitleWithCustomer', {
        ref: item.reference,
        customer: item.customerName,
      })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          {editable && onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              {t('common.edit')}
            </Button>
          )}
          {decidable && onReject && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {decidable && onApprove && (
            <Button
              onClick={onApprove}
              disabled={br12Blocked}
              title={br12Blocked ? t('exportSales.br12ReleaseDisabled') : undefined}
            >
              {t('exportSales.releaseForDispatch')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.detailsBody}>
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

        {uploadError && <Callout tone="crit">{uploadError}</Callout>}

        {/*Stacked full-width Shipment summary (2-col grid) above Export documents table */}
        <section className={styles.panelCard} aria-labelledby="shipment-summary-heading">
          <h3 id="shipment-summary-heading" className={styles.panelHeading}>
            {t('exportSales.shipmentHeading')}
          </h3>
          <dl className={styles.shipmentGrid}>
            {shipmentRows.map(([label, value]) => (
              <div key={label}>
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
                  const isBusy = busyDocType === doc.type;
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
                                  disabled={busyDocType !== null}
                                >
                                  {t('exportSales.replace')}
                                </button>
                                <button
                                  type="button"
                                  className={styles.removeLink}
                                  onClick={() => void handleRemoveDocument(doc.type)}
                                  disabled={busyDocType !== null}
                                >
                                  {t('exportSales.remove')}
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
                            disabled={busyDocType !== null}
                          >
                            {isBusy ? t('exportSales.uploading') : t('exportSales.upload')}
                          </button>
                        ) : (
                          <span className={styles.muted}>{t('exportSales.upload')}</span>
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
