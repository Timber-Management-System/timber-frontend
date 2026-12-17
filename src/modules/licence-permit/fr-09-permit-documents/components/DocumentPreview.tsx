'use client';

/**
 * In-app document viewer for uploaded scans (PDF / Image) and generated compliance / audit reports.
 * The stored file is fetched from the backend (or the in-memory mock store). Images are drawn onto a
 * <canvas>; PDFs are shown through a local object URL forced to application/pdf, so no URL from the
 * server flows into DOM attributes. A static sample PDF is shown while no file is available.
 */
import { useEffect, useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { fetchDocumentFile } from '../api/permit-documents.api';
import { formatFileSize } from '../schemas/permit-document.schema';
import type { PermitDocument } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';
import { STATUS_TONE, categoryKey, statusKey } from './status';

// Static sample PDF from /public, shown when the stored file cannot be loaded.
const SAMPLE_PDF_PATH = '/sample-permit-document.pdf';

export function DocumentPreview({ doc, includedDocs = [] }: { doc: PermitDocument; includedDocs?: PermitDocument[] }) {
  const t = useT();
  const locale = useLocale();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [loaded, setLoaded] = useState<{ id: string; blob: Blob; pdfUrl?: string }>();

  useEffect(() => {
    let cancelled = false;
    let pdfUrl: string | undefined;
    fetchDocumentFile(doc)
      .then((blob) => {
        if (cancelled || !blob) return;
        if (doc.format === 'PDF' && typeof URL.createObjectURL === 'function') {
          pdfUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        }
        setLoaded({ id: doc.id, blob, pdfUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [doc]);

  const current = loaded?.id === doc.id ? loaded : undefined;
  const uploadedFile = current?.blob;
  const pdfSrc = current?.pdfUrl ?? SAMPLE_PDF_PATH;
  const isImageUpload = doc.format === 'IMAGE' && Boolean(uploadedFile);
  const isReport = doc.category === 'COMPLIANCE_REPORT';

  useEffect(() => {
    if (!isImageUpload || !uploadedFile || typeof createImageBitmap !== 'function') return;
    let cancelled = false;
    void createImageBitmap(uploadedFile).then((bitmap) => {
      if (cancelled || !canvasRef.current) {
        bitmap.close();
        return;
      }
      const canvas = canvasRef.current;
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(bitmap, 0, 0);
      bitmap.close();
    });
    return () => {
      cancelled = true;
    };
  }, [isImageUpload, uploadedFile]);

  return (
    <div className={styles.form}>
      {!uploadedFile && <Callout tone="info">{t('permitDocs.preview.sampleNotice')}</Callout>}

      {doc.format === 'IMAGE' && !uploadedFile ? (
        <article className={styles.sheet} aria-label={doc.title}>
          <header className={styles.sheetHead}>
            <div>
              <p className={styles.sheetOrg}>{t('permitDocs.preview.sheetOrg')}</p>
              <h4 className={styles.sheetTitle}>{doc.title}</h4>
              <p className={styles.sheetMeta}>
                <span className={styles.mono}>{doc.docId}</span> · v{doc.version}.0 · {t(categoryKey(doc.category))}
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
                {formatDate(doc.uploadedAt, locale)} - {doc.uploadedBy}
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
            {doc.format === 'PDF' && (
              <a href={pdfSrc} target="_blank" rel="noopener noreferrer" className={styles.previewLink}>
                {t('permitDocs.preview.openTab')}
              </a>
            )}
          </div>

          {isImageUpload ? (
            <div className={styles.previewImageBox}>
              <canvas ref={canvasRef} aria-label={doc.title} className={styles.previewImg} />
            </div>
          ) : (
            <iframe src={pdfSrc} title={doc.title} className={styles.previewPdf} />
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
