'use client';

/**
 * FR-43 Export Sales - inline export document preview modal.
 *
 * - PDF files render inline via <iframe> with Open in new tab + Download fallbacks.
 * - Image files (PNG/JPG) render inline via <img>.
 * - Office/spreadsheet files (XLS/XLSX/DOC/DOCX/CSV) provide safe download / open-in-new-tab
 *   actions without external viewer libraries.
 */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { resolvePreviewFileUrl } from '../api/export-sales.mock';
import type { ExportDocument } from '../types/export-sales.types';

import { DocumentImageViewer } from './DocumentImageViewer';
import styles from './ExportSalesPage.module.css';
import { classifyFilePreview, getDocVerificationStatus } from './revision';
import { DOC_VERIFICATION_TONE, ITEM_DOC_TONE, docTypeKey, docVerificationKey, itemDocStatusKey } from './status';

export function DocumentPreviewDialog({
  orderRef,
  doc,
  onClose,
}: {
  orderRef: string;
  doc: ExportDocument;
  onClose: () => void;
}) {
  const t = useT();
  const previewUrl = resolvePreviewFileUrl(doc.fileUrl);
  const previewKind = classifyFilePreview(doc.fileName, doc.mimeType);

  const verificationStatus = getDocVerificationStatus(doc);
  const docLabel = t(docTypeKey(doc.type));
  const canOpenInline = previewKind === 'pdf' || previewKind === 'image';

  function triggerDownload() {
    if (!previewUrl) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = doc.fileName ?? docLabel;
    link.click();
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size={previewUrl && canOpenInline ? 'lg' : 'md'}
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.previewTitle', { doc: docLabel, ref: orderRef })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        previewUrl ? (
          <>
            {canOpenInline && (
              <Button
                variant="secondary"
                leftIcon={<Icon name="arrowUpRight" size={14} />}
                onClick={() => window.open(previewUrl, '_blank', 'noopener,noreferrer')}
              >
                {t('exportSales.openNewTab')}
              </Button>
            )}
            <Button leftIcon={<Icon name="download" size={14} />} onClick={triggerDownload}>
              {t('exportSales.downloadFile')}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className={styles.previewBody}>
        <div className={styles.previewMeta}>
          <span className={styles.previewMetaItem}>
            <span className={styles.previewMetaLabel}>{t('exportSales.docCol.number')}:</span>
            <span className={styles.mono}>{doc.number ?? '-'}</span>
          </span>
          <span className={styles.previewMetaItem}>
            <span className={styles.previewMetaLabel}>{t('exportSales.docCol.issuedBy')}:</span>
            <span>{doc.issuedBy}</span>
          </span>
          <span className={styles.previewMetaItem}>
            <span className={styles.previewMetaLabel}>{t('exportSales.docCol.file')}:</span>
            <span className={styles.mono}>{doc.fileName ?? '-'}</span>
          </span>
          <span className={styles.previewMetaItem}>
            <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
            {doc.status === 'READY' && (
              <Badge tone={DOC_VERIFICATION_TONE[verificationStatus]}>
                {t(docVerificationKey(verificationStatus))}
              </Badge>
            )}
          </span>
        </div>

        {doc.defectNote && (
          <Callout tone="crit">
            <strong>{t('exportSales.defectNoteLabel')}:</strong> {doc.defectNote}
          </Callout>
        )}

        {!previewUrl ? (
          <Callout tone="warn">{t('exportSales.previewUnavailable')}</Callout>
        ) : previewKind === 'pdf' ? (
          <div className={styles.previewStage}>
            <iframe src={previewUrl} title={doc.fileName ?? docLabel} className={styles.previewFrame} />
          </div>
        ) : previewKind === 'image' ? (
          <DocumentImageViewer key={previewUrl} src={previewUrl} alt={doc.fileName ?? docLabel} />
        ) : (
          <div className={styles.previewFallback}>
            <span className={styles.previewFallbackIcon} aria-hidden="true">
              <Icon name="file" size={28} />
            </span>
            <p className={styles.previewFallbackName}>{doc.fileName ?? docLabel}</p>
            <p className={styles.previewFallbackText}>{t('exportSales.previewOfficeNotice')}</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
