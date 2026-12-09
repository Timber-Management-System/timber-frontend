'use client';

/**
 * View / review popup for a permit document or compliance report.
 * Includes two sub-views:
 *   1. Document Preview (in-app PDF/Image viewer or official document/report sheet)
 *   2. Metadata & Audit Trail (versioning, SHA-256 checksum, Legal Hold, and FR-03 audit log)
 *
 * Enforces Maker-Checker (Separation of Duties): the uploader cannot verify/reject their own scan.
 */
import { useState, type ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { formatFileSize } from '../schemas/permit-document.schema';
import type { PermitDocument } from '../types/permit-document.types';

import { DocumentPreview } from './DocumentPreview';
import styles from './PermitDocumentsPage.module.css';
import { STATUS_TONE, categoryKey, statusKey } from './status';

export function DocumentDetailsDialog({
  doc,
  allDocs = [],
  currentUser = '',
  initialTab = 'preview',
  onClose,
  onVerify,
  onReject,
  onReplace,
  onToggleLegalHold,
  onDownload,
  onExportAuditPack,
}: {
  doc: PermitDocument;
  /** Used to list included verified permit documents inside a compliance report (WR-07). */
  allDocs?: PermitDocument[];
  /** Used for Maker-Checker (uploadedBy !== currentUser). */
  currentUser?: string;
  initialTab?: 'preview' | 'details';
  onClose: () => void;
  onVerify?: () => void;
  onReject?: () => void;
  onReplace?: () => void;
  onToggleLegalHold?: () => void;
  onDownload?: () => void;
  onExportAuditPack?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [tab, setTab] = useState<'preview' | 'details'>(initialTab);

  const pending = doc.status === 'PENDING_REVIEW';
  const isReport = doc.category === 'COMPLIANCE_REPORT';
  const isOwnUpload = Boolean(currentUser && doc.uploadedBy === currentUser);
  const canReplace = !isReport && !doc.supersededByDocId && (doc.status === 'REJECTED' || doc.status === 'VERIFIED');
  const includedIds = new Set(doc.includedDocIds ?? []);
  const includedDocs = isReport ? allDocs.filter((d) => includedIds.has(d.id)) : [];

  const rows: [string, ReactNode][] = [
    [
      t('permitDocs.field.docId'),
      <span key="docId" className={styles.mono}>
        {doc.docId} (v{doc.version}.0)
      </span>,
    ],
    [t('permitDocs.field.title'), doc.title],
    [
      t('permitDocs.field.file'),
      <span key="file" className={styles.mono}>
        {doc.fileName} ({formatFileSize(doc.fileSize)})
      </span>,
    ],
    [t('permitDocs.field.category'), t(categoryKey(doc.category))],
    [
      t('permitDocs.field.linked'),
      isReport ? (
        t('permitDocs.allActivePermits', { n: doc.linkedCount ?? 0 })
      ) : (
        <span key="linked">
          <span className={styles.mono}>{doc.linkedRef}</span>
          {doc.linkedNote ? ` (${doc.linkedNote})` : ''}
        </span>
      ),
    ],
    [t('permitDocs.field.uploaded'), `${formatDate(doc.uploadedAt, locale)} - ${doc.uploadedBy}`],
    [
      t('permitDocs.field.retentionStatus'),
      <span key="status" className={styles.inlineBadges}>
        <Badge tone={STATUS_TONE[doc.status]}>{t(statusKey(doc.status))}</Badge>
        {doc.legalHold?.active && <Badge tone="warn">{t('permitDocs.erp.legalHoldBadge')}</Badge>}
        {doc.supersededByDocId && <Badge tone="neutral">{t('permitDocs.erp.supersededBadge')}</Badge>}
      </span>,
    ],
    [t('permitDocs.field.retainUntil'), formatDate(`${doc.retainUntil}T00:00:00Z`, locale)],
    [
      t('permitDocs.erp.checksum'),
      <code key="sha" className={styles.checksumCode}>
        {doc.checksumSha256}
      </code>,
    ],
  ];

  if (doc.periodFrom && doc.periodTo) {
    rows.push([
      t('permitDocs.field.period'),
      `${formatDate(`${doc.periodFrom}T00:00:00Z`, locale)} – ${formatDate(`${doc.periodTo}T00:00:00Z`, locale)}`,
    ]);
  }
  if (doc.replacesDocId) {
    rows.push([
      t('permitDocs.field.replaces'),
      <span key="replaces" className={styles.mono}>
        {doc.replacesDocId}
      </span>,
    ]);
  }
  if (doc.supersededByDocId) {
    rows.push([
      t('permitDocs.erp.supersededBy'),
      <span key="supersededBy" className={styles.mono}>
        {doc.supersededByDocId}
      </span>,
    ]);
  }
  if (doc.legalHold?.active && doc.legalHold.reason) {
    rows.push([t('permitDocs.erp.legalHoldReason'), doc.legalHold.reason]);
  }
  if (doc.note) rows.push([t('permitDocs.field.note'), doc.note]);
  if (doc.decisionReason) rows.push([t('permitDocs.field.decisionReason'), doc.decisionReason]);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t('permitDocs.eyebrow')}
      title={t('permitDocs.viewTitle', { ref: doc.docId })}
      subheader={
        <div className={styles.dialogTabs} role="tablist" aria-label={t('permitDocs.preview.tabsLabel')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            className={[styles.tab, tab === 'preview' && styles.tabActive].filter(Boolean).join(' ')}
            onClick={() => setTab('preview')}
          >
            {t('permitDocs.preview.tabPreview')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'details'}
            className={[styles.tab, tab === 'details' && styles.tabActive].filter(Boolean).join(' ')}
            onClick={() => setTab('details')}
          >
            {t('permitDocs.preview.tabDetails')}
          </button>
        </div>
      }
      closeLabel={t('common.close')}
      footerStart={
        onToggleLegalHold && (
          <Button variant="ghost" size="sm" leftIcon={<Icon name="lock" />} onClick={onToggleLegalHold}>
            {doc.legalHold?.active ? t('permitDocs.erp.releaseHold') : t('permitDocs.erp.placeHold')}
          </Button>
        )
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {isReport && (
            <Button variant="secondary" leftIcon={<Icon name="file" />} onClick={() => window.print()}>
              {t('permitDocs.print')}
            </Button>
          )}
          {isReport && onExportAuditPack && (
            <Button variant="secondary" leftIcon={<Icon name="shield" />} onClick={onExportAuditPack}>
              {t('permitDocs.erp.auditPack')}
            </Button>
          )}
          {onDownload && (
            <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={onDownload}>
              {t('permitDocs.download')}
            </Button>
          )}
          {canReplace && onReplace && (
            <Button variant="secondary" leftIcon={<Icon name="refresh" />} onClick={onReplace}>
              {t('permitDocs.replace.button')}
            </Button>
          )}
          {pending && onReject && !isOwnUpload && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {pending && onVerify && !isOwnUpload && <Button onClick={onVerify}>{t('permitDocs.verify')}</Button>}
        </>
      }
    >
      {pending && isOwnUpload && (onVerify || onReject) && (
        <div className={styles.dialogAlert}>
          <Callout tone="warn" title={t('permitDocs.erp.makerCheckerTitle')}>
            {t('permitDocs.erp.makerCheckerBlocked')}
          </Callout>
        </div>
      )}

      {tab === 'preview' ? (
        <DocumentPreview doc={doc} includedDocs={includedDocs} />
      ) : (
        <>
          <dl className={styles.details}>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <h3 className={styles.sectionTitle}>{t('permitDocs.auditTrail')}</h3>
          <ol className={styles.trail}>
            {doc.audit.map((entry, idx) => (
              <li key={`${entry.at}-${entry.action}-${idx}`}>
                <span className={styles.trailAction}>{t(`permitDocs.auditAction.${entry.action}`)}</span>
                <span className={styles.trailMeta}>
                  {formatDate(entry.at, locale)} {formatTime(entry.at, locale)} · {entry.by}
                </span>
                {entry.note && <span className={styles.trailNote}>{entry.note}</span>}
              </li>
            ))}
          </ol>

          <Callout tone="info">
            {t('permitDocs.immutableNotice', { date: formatDate(`${doc.retainUntil}T00:00:00Z`, locale) })}
          </Callout>
        </>
      )}
    </Dialog>
  );
}
