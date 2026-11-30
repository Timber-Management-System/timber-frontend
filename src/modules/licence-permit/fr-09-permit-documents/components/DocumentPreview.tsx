'use client';

/**
 * In-app document viewer for uploaded scans (PDF / Image) and generated compliance / audit reports.
 * Opens the real uploaded file when available (`doc.fileUrl` or session upload), or a SAMPLE DOCUMENT
 * PDF / preview sheet while running without backend file storage.
 */
import { useMemo, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { getDocumentPreviewUrl } from '../api/permit-documents.api';
import { getSamplePdfUrl } from '../api/sample-document';
import { formatFileSize } from '../schemas/permit-document.schema';
import type { PermitDocument } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';
import { STATUS_TONE, categoryKey, statusKey } from './status';

export function DocumentPreview({
  doc,
  includedDocs = [],
}: {
  doc: PermitDocument;
  includedDocs?: PermitDocument[];
}) {
  const t = useT();
  const locale = useLocale();
  const [zoomed, setZoomed] = useState(false);

  // SAMPLE DOCUMENT: uses session-uploaded File blob URL or constant sample PDF until backend storage is connected.
  const sessionBlobUrl = getDocumentPreviewUrl(doc.id);
  const isSample = !sessionBlobUrl;
  const pdfUrl = useMemo(
    () => (doc.format === 'PDF' ? (sessionBlobUrl ?? getSamplePdfUrl()) : undefined),
    [sessionBlobUrl, doc.format],
  );
  const viewUrl = sessionBlobUrl ?? pdfUrl;
  const isReport = doc.category === 'COMPLIANCE_REPORT';

  return (
    <div className={styles.form}>
      {isSample && <Callout tone="info">{t('permitDocs.preview.sampleNotice')}</Callout>}

      {doc.format === 'IMAGE' && !sessionBlobUrl ? (
        <article className={styles.sheet} aria-label={doc.title}>
          <header className={styles.sheetHead}>
            <div>
              <p className={styles.sheetOrg}>{t('permitDocs.preview.sheetOrg')}</p>
              <h4 className={styles.sheetTitle}>{doc.title}</h4>
              <p className={styles.sheetMeta}>
                <span className={styles.mono}>{doc.docId}</span> · v{doc.version}.0 ·{' '}
                {t(categoryKey(doc.category))}
              </p>
            </div>
            <div className={styles.sheetBadges}>
              <Badge tone={STATUS_TONE[doc.status]}>{t(statusKey(doc.status))}</Badge>
              {doc.legalHold?.active && <Badge tone="warn">{t('permitDocs.erp.legalHoldBadge')}</Badge>}
            </div>
          </header>
          <div className={styles.sheetGrid}>
            <div>
              <span>{t('permitDocs.field.file')}</span>
              <strong className={styles.mono}>
                {doc.fileName} ({formatFileSize(doc.fileSize)})
              </strong>
            </div>
            <div>
              <span>{t('permitDocs.field.linked')}</span>
              <strong>
                <span className={styles.mono}>{doc.linkedRef}</span>
                {doc.linkedNote ? ` (${doc.linkedNote})` : ''}
              </strong>
            </div>
            <div>
              <span>{t('permitDocs.field.uploaded')}</span>
              <strong>
                {formatDate(doc.uploadedAt, locale)} — {doc.uploadedBy}
              </strong>
            </div>
            <div>
              <span>{t('permitDocs.field.retainUntil')}</span>
              <strong>{formatDate(`${doc.retainUntil}T00:00:00Z`, locale)}</strong>
            </div>
          </div>
          <div className={styles.sheetBodyNote}>
            <Icon name="shield" size={16} />
            <span>{t('permitDocs.preview.archivedNotice')}</span>
          </div>
        </article>
      ) : (
        <div className={styles.previewFrame}>
          <div className={styles.previewToolbar}>
            <span className={styles.mono}>
              {doc.fileName} ({formatFileSize(doc.fileSize)})
            </span>
            <div className={styles.previewTools}>
              {doc.format === 'IMAGE' && sessionBlobUrl && (
                <Button variant="ghost" size="sm" onClick={() => setZoomed((z) => !z)}>
                  {zoomed ? t('permitDocs.preview.fit') : t('permitDocs.preview.zoom')}
                </Button>
              )}
              {viewUrl && (
                <a href={viewUrl} target="_blank" rel="noopener noreferrer" className={styles.previewLink}>
                  {t('permitDocs.preview.openTab')}
                </a>
              )}
            </div>
          </div>

          {doc.format === 'IMAGE' && sessionBlobUrl ? (
            <div className={styles.previewImageBox}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sessionBlobUrl}
                alt={doc.title}
                className={zoomed ? styles.previewImgZoomed : styles.previewImg}
              />
            </div>
          ) : (
            pdfUrl && <iframe src={pdfUrl} title={doc.title} className={styles.previewPdf} />
          )}
        </div>
      )}

      {isReport && includedDocs.length > 0 && (
        <div className={styles.sheetTableBox}>
          <p className={styles.sheetSubhead}>{t('permitDocs.report.includedDocs', { n: includedDocs.length })}</p>
          <div className={styles.includedWrap}>
            <table className={styles.includedTable}>
              <thead>
                <tr>
                  <th scope="col">{t('permitDocs.field.docId')}</th>
                  <th scope="col">{t('permitDocs.field.title')}</th>
                  <th scope="col">{t('permitDocs.field.linked')}</th>
                  <th scope="col">{t('permitDocs.field.uploaded')}</th>
                </tr>
              </thead>
              <tbody>
                {includedDocs.map((item) => (
                  <tr key={item.id}>
                    <td className={styles.mono}>{item.docId}</td>
                    <td>{item.title}</td>
                    <td className={styles.mono}>{item.linkedRef}</td>
                    <td>{formatDate(item.uploadedAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
