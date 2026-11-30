'use client';

/**
 * In-app document viewer for uploaded scans (PDF / Image) and generated compliance / audit reports.
 * Opens the real uploaded file when available (`doc.fileUrl` or session upload), or a SAMPLE DOCUMENT
 * PDF / Image preview while running without backend file storage.
 */
import { useMemo, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { getDocumentPreviewUrl } from '../api/permit-documents.api';
import { resolveDocumentFileUrl } from '../api/sample-document';
import { formatFileSize } from '../schemas/permit-document.schema';
import type { PermitDocument } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';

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

  const sessionBlobUrl = getDocumentPreviewUrl(doc.id);
  const isSample = !doc.fileUrl && !sessionBlobUrl;
  // SAMPLE DOCUMENT: `resolveDocumentFileUrl` returns a sample PDF/Image when no database `fileUrl` exists yet.
  const fileUrl = useMemo(() => resolveDocumentFileUrl(doc, sessionBlobUrl), [doc, sessionBlobUrl]);
  const isReport = doc.category === 'COMPLIANCE_REPORT';

  return (
    <div className={styles.form}>
      {isSample && <Callout tone="info">{t('permitDocs.preview.sampleNotice')}</Callout>}

      <div className={styles.previewFrame}>
        <div className={styles.previewToolbar}>
          <span className={styles.mono}>
            {doc.fileName} ({formatFileSize(doc.fileSize)})
          </span>
          <div className={styles.previewTools}>
            {doc.format === 'IMAGE' && (
              <Button variant="ghost" size="sm" onClick={() => setZoomed((z) => !z)}>
                {zoomed ? t('permitDocs.preview.fit') : t('permitDocs.preview.zoom')}
              </Button>
            )}
            <a href={fileUrl} target="_blank" rel="noopener noreferrer" className={styles.previewLink}>
              {t('permitDocs.preview.openTab')}
            </a>
          </div>
        </div>

        {doc.format === 'IMAGE' ? (
          <div className={styles.previewImageBox}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fileUrl}
              alt={doc.title}
              className={zoomed ? styles.previewImgZoomed : styles.previewImg}
            />
          </div>
        ) : (
          <iframe src={fileUrl} title={doc.title} className={styles.previewPdf} />
        )}
      </div>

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
