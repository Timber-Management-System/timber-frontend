'use client';

/** S-02.7 Permit documents & compliance reports (FR-09, BR-06, BR-09). */
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  buildAuditPackManifest,
  decidePermitDocument,
  downloadComplianceReport,
  listLinkablePermits,
  setDocumentLegalHold,
} from '../api/permit-documents.api';
import { usePermitDocuments } from '../hooks/usePermitDocuments';
import {
  computePermitReadiness,
  filterDocuments,
  formatFileSize,
  isSlaOverdue,
  summarize,
} from '../schemas/permit-document.schema';
import type {
  DocDecision,
  DocFilters,
  LinkablePermit,
  PermitDocument,
  PermitReadinessStatus,
} from '../types/permit-document.types';

import { DocumentDetailsDialog } from './DocumentDetailsDialog';
import { GenerateReportDialog } from './GenerateReportDialog';
import styles from './PermitDocumentsPage.module.css';
import { STATUSES, STATUS_TONE, UPLOAD_CATEGORIES, categoryKey, statusKey } from './status';
import { SummaryCards } from './SummaryCards';
import { UploadDocumentDialog } from './UploadDocumentDialog';
import { VerifyDocumentDialog } from './VerifyDocumentDialog';

const AREA: Area = 'licences-permits';
const PAGE_SIZES = [10, 25, 50];
const NO_FILTERS: DocFilters = { category: 'ALL', status: '', format: '', search: '', onlySlaOverdue: false };
const TABS: DocFilters['category'][] = ['ALL', ...UPLOAD_CATEGORIES];

const READINESS_TONE: Record<PermitReadinessStatus, BadgeTone> = {
  COMPLIANT: 'ok',
  PENDING: 'warn',
  MISSING: 'crit',
  EXPIRED: 'crit',
};

type Popup =
  | { kind: 'upload' }
  | { kind: 'replace'; doc: PermitDocument }
  | { kind: 'report' }
  | { kind: 'view'; doc: PermitDocument; tab: 'preview' | 'details' }
  | { kind: 'verify'; doc: PermitDocument }
  | { kind: 'reject'; doc: PermitDocument }
  | { kind: 'legalHold'; doc: PermitDocument }
  | null;

export function PermitDocumentsPage() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const actor = { actor: user?.fullName ?? '' };
  const canCreate = usePermission(AREA, 'C');
  const canApprove = usePermission(AREA, 'A');
  const { docs, loading, error, replace, reload } = usePermitDocuments();

  const [permits, setPermits] = useState<LinkablePermit[]>([]);
  const [showReadiness, setShowReadiness] = useState(false);
  const [filters, setFilters] = useState<DocFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listLinkablePermits()
      .then((list) => {
        if (!cancelled) setPermits(list);
      })
      .catch(() => {
        // Non-blocking: readiness strip stays hidden if permits fail to load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => summarize(docs), [docs]);
  const readiness = useMemo(() => computePermitReadiness(permits, docs), [permits, docs]);
  const compliantCount = readiness.filter((r) => r.status === 'COMPLIANT').length;
  const filtered = useMemo(() => filterDocuments(docs, filters), [docs, filters]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * pageSize, current * pageSize);
  const from = filtered.length === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, filtered.length);

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage(null);
    setPopup(next);
  };
  const setFilter = (patch: Partial<DocFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  const saved = (doc: PermitDocument, text: string) => {
    replace(doc);
    setMessage({ tone: 'ok', text });
  };

  async function decide(doc: PermitDocument, decision: DocDecision, reason: string) {
    const updated = await decidePermitDocument(doc.id, decision, reason, actor);
    saved(
      updated,
      t(decision === 'VERIFIED' ? 'permitDocs.verifiedMsg' : 'permitDocs.rejectedMsg', { ref: doc.docId }),
    );
  }

  async function toggleHold(doc: PermitDocument, reason: string) {
    const nextActive = !doc.legalHold?.active;
    const updated = await setDocumentLegalHold(doc.id, nextActive, reason, actor);
    saved(
      updated,
      t(nextActive ? 'permitDocs.erp.holdPlacedMsg' : 'permitDocs.erp.holdReleasedMsg', { ref: doc.docId }),
    );
  }

  async function download(doc: PermitDocument) {
    setDownloading(doc.id);
    setMessage(null);
    try {
      const columns = ['docId', 'title', 'file', 'linked', 'linkedNote', 'category', 'status', 'uploaded', 'retainUntil'].map(
        (k) => t(`permitDocs.csv.${k}`),
      );
      const result = await downloadComplianceReport(doc, columns, actor);
      const url = URL.createObjectURL(result.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.fileName;
      a.click();
      URL.revokeObjectURL(url);
      replace(result.doc);
    } catch {
      setMessage({ tone: 'crit', text: t('permitDocs.downloadError') });
    } finally {
      setDownloading(null);
    }
  }

  function exportAuditPack(doc: PermitDocument) {
    const blob = buildAuditPackManifest(doc, docs);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.docId}_Audit_Pack.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function linked(doc: PermitDocument): ReactNode {
    if (doc.category === 'COMPLIANCE_REPORT') {
      return t('permitDocs.allActivePermits', { n: doc.linkedCount ?? 0 });
    }
    return (
      <>
        <span className={styles.mono}>{doc.linkedRef}</span>
        {doc.linkedNote && <span className={styles.sub}>{doc.linkedNote}</span>}
      </>
    );
  }

  function rowActions(doc: PermitDocument): ReactNode {
    const isOwnUpload = Boolean(user?.fullName && doc.uploadedBy === user.fullName);
    const view = (
      <Button
        variant="secondary"
        size="sm"
        onClick={() => open({ kind: 'view', doc, tab: 'preview' })}
        aria-label={t('permitDocs.viewDoc', { ref: doc.docId })}
      >
        {t('common.view')}
      </Button>
    );
    let second: ReactNode = null;
    if (doc.status === 'REGULATOR_READY') {
      second = (
        <Button
          variant="secondary"
          size="sm"
          loading={downloading === doc.id}
          onClick={() => void download(doc)}
          aria-label={t('permitDocs.downloadDoc', { ref: doc.docId })}
        >
          {t('permitDocs.download')}
        </Button>
      );
    } else if (doc.status === 'PENDING_REVIEW' && canApprove && !isOwnUpload) {
      second = (
        <Button
          size="sm"
          onClick={() => open({ kind: 'verify', doc })}
          aria-label={t('permitDocs.verifyDoc', { ref: doc.docId })}
        >
          {t('permitDocs.verify')}
        </Button>
      );
    } else {
      second = (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => open({ kind: 'view', doc, tab: 'details' })}
          aria-label={t('permitDocs.auditDoc', { ref: doc.docId })}
        >
          {t('permitDocs.audit')}
        </Button>
      );
    }
    return (
      <div className={styles.rowActions}>
        {view}
        {second}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('permitDocs.breadcrumb') }, { label: t('permitDocs.navTitle') }]}
        title={t('permitDocs.title')}
        description={t('permitDocs.description', { years: summary.retentionYears })}
        actions={
          canCreate && (
            <>
              <Button leftIcon={<Icon name="clipboard" />} onClick={() => open({ kind: 'report' })}>
                {t('permitDocs.generate')}
              </Button>
              <Button variant="secondary" leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'upload' })}>
                {t('permitDocs.upload.button')}
              </Button>
            </>
          )
        }
      />

      <SummaryCards summary={summary} loading={loading} />

      {readiness.length > 0 && (
        <section className={styles.readinessBar} aria-label={t('permitDocs.erp.readinessTitle')}>
          <div className={styles.readinessHead}>
            <div className={styles.readinessSummary}>
              <Icon name="shield" size={18} />
              <strong>{t('permitDocs.erp.readinessTitle')}</strong>
              <span>
                {t('permitDocs.erp.readinessStats', {
                  compliant: compliantCount,
                  total: readiness.length,
                })}
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setShowReadiness((s) => !s)}>
              {showReadiness ? t('permitDocs.erp.hideMatrix') : t('permitDocs.erp.showMatrix')}
            </Button>
          </div>
          {showReadiness && (
            <ul className={styles.readinessGrid}>
              {readiness.map(({ permit, status, verifiedCount, pendingCount }) => (
                <li key={permit.ref} className={styles.readinessItem}>
                  <div>
                    <span className={styles.mono}>{permit.ref}</span>
                    <span className={styles.sub}>{permit.note}</span>
                  </div>
                  <div className={styles.readinessRight}>
                    <span className={styles.sub}>
                      {t('permitDocs.erp.docCounts', { verified: verifiedCount, pending: pendingCount })}
                    </span>
                    <Badge tone={READINESS_TONE[status]}>{t(`permitDocs.erp.readiness.${status}`)}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone={message.tone}>{message.text}</Callout>}
      </div>

      <section className={styles.filterCard} aria-label={t('permitDocs.filters')}>
        <div className={styles.filterTopRow}>
          <div className={styles.tabs} role="group" aria-label={t('permitDocs.categoryFilter')}>
            {TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                className={[styles.tab, filters.category === tab && styles.tabActive].filter(Boolean).join(' ')}
                aria-pressed={filters.category === tab}
                onClick={() => setFilter({ category: tab })}
              >
                {t(`permitDocs.tabs.${tab}`)}
              </button>
            ))}
          </div>
          {summary.overdueSla > 0 && (
            <button
              type="button"
              className={[styles.slaPill, filters.onlySlaOverdue && styles.slaPillActive].filter(Boolean).join(' ')}
              aria-pressed={Boolean(filters.onlySlaOverdue)}
              onClick={() => setFilter({ onlySlaOverdue: !filters.onlySlaOverdue })}
            >
              <Icon name="warning" size={14} />
              <span>{t('permitDocs.erp.slaFilter', { n: summary.overdueSla })}</span>
            </button>
          )}
        </div>
        <div className={styles.filters} role="search">
          <SelectField
            label={t('permitDocs.field.status')}
            value={filters.status}
            onChange={(e) => setFilter({ status: e.target.value as DocFilters['status'] })}
            placeholder={t('permitDocs.allDocuments')}
            options={STATUSES.map((s) => ({ value: s, label: t(statusKey(s)) }))}
          />
          <SelectField
            label={t('permitDocs.field.docType')}
            value={filters.format}
            onChange={(e) => setFilter({ format: e.target.value as DocFilters['format'] })}
            placeholder={t('permitDocs.allFormats')}
            options={[
              { value: 'PDF', label: t('permitDocs.format.PDF') },
              { value: 'IMAGE', label: t('permitDocs.format.IMAGE') },
            ]}
          />
          <TextField
            label={t('common.search')}
            icon="search"
            type="search"
            placeholder={t('permitDocs.searchPlaceholder')}
            value={filters.search}
            onChange={(e) => setFilter({ search: e.target.value })}
          />
        </div>
      </section>

      <div className={styles.tableCard}>
        {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-busy={loading}>
            <caption className="sr-only">{t('permitDocs.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('permitDocs.field.docId')}</th>
                <th scope="col">{t('permitDocs.field.titleFile')}</th>
                <th scope="col">{t('permitDocs.field.linked')}</th>
                <th scope="col">{t('permitDocs.field.category')}</th>
                <th scope="col">{t('permitDocs.field.uploaded')}</th>
                <th scope="col">{t('permitDocs.field.retentionStatus')}</th>
                <th scope="col" className={styles.actionsHead}>
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    {t('common.loading')}
                  </td>
                </tr>
              )}
              {!loading && !error && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    {t('common.noRecords')}
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((doc) => {
                  const overdue = isSlaOverdue(doc);
                  return (
                    <tr key={doc.id}>
                      <td>
                        <button
                          type="button"
                          className={styles.ref}
                          onClick={() => open({ kind: 'view', doc, tab: 'preview' })}
                        >
                          {doc.docId}
                        </button>
                        <span className={styles.sub}>v{doc.version}.0</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.fileBtn}
                          onClick={() => open({ kind: 'view', doc, tab: 'preview' })}
                        >
                          <span className={styles.docTitle}>{doc.title}</span>
                          <span className={styles.sub}>
                            {doc.fileName} ({formatFileSize(doc.fileSize)})
                          </span>
                        </button>
                      </td>
                      <td>{linked(doc)}</td>
                      <td>
                        <span className={styles.pill}>{t(categoryKey(doc.category))}</span>
                      </td>
                      <td className={styles.nowrap}>
                        {formatDate(doc.uploadedAt, locale)}
                        {overdue && <span className={styles.slaSub}>{t('permitDocs.erp.slaOverdue')}</span>}
                      </td>
                      <td>
                        <div className={styles.statusStack}>
                          <Badge tone={STATUS_TONE[doc.status]}>{t(statusKey(doc.status))}</Badge>
                          {doc.legalHold?.active && <Badge tone="warn">{t('permitDocs.erp.legalHoldBadge')}</Badge>}
                          {doc.supersededByDocId && (
                            <Badge tone="neutral">{t('permitDocs.erp.supersededBadge')}</Badge>
                          )}
                        </div>
                      </td>
                      <td className={styles.actionsCell}>{rowActions(doc)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        <div className={styles.pager}>
          <span>{t('permitDocs.showing', { from, to, total: filtered.length })}</span>
          <div className={styles.pagerEnd}>
            <label className={styles.pageSize}>
              <span>{t('permitDocs.rowsPerPage')}</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <nav className={styles.pages} aria-label={t('common.pagination')}>
              <Button variant="ghost" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
                ‹ {t('common.prev')}
              </Button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <Button
                  key={p}
                  variant={p === current ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-current={p === current ? 'page' : undefined}
                  onClick={() => setPage(p)}
                >
                  {p}
                </Button>
              ))}
              <Button variant="ghost" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>
                {t('common.next')} ›
              </Button>
            </nav>
          </div>
        </div>
      </div>

      {(popup?.kind === 'upload' || popup?.kind === 'replace') && (
        <UploadDocumentDialog
          actor={actor.actor}
          existingDocs={docs}
          replacesDoc={popup.kind === 'replace' ? popup.doc : undefined}
          onClose={close}
          onSaved={(doc) => {
            if (popup.kind === 'replace') reload();
            saved(
              doc,
              t(popup.kind === 'replace' ? 'permitDocs.replacedMsg' : 'permitDocs.uploadedMsg', {
                ref: doc.docId,
                oldRef: popup.kind === 'replace' ? popup.doc.docId : '',
              }),
            );
          }}
        />
      )}

      {popup?.kind === 'report' && (
        <GenerateReportDialog
          actor={actor.actor}
          onClose={close}
          onSaved={(doc) => saved(doc, t('permitDocs.generatedMsg', { ref: doc.docId }))}
        />
      )}

      {popup?.kind === 'view' && (
        <DocumentDetailsDialog
          doc={popup.doc}
          allDocs={docs}
          currentUser={actor.actor}
          initialTab={popup.tab}
          onClose={close}
          onVerify={canApprove ? () => open({ kind: 'verify', doc: popup.doc }) : undefined}
          onReject={canApprove ? () => open({ kind: 'reject', doc: popup.doc }) : undefined}
          onReplace={canCreate ? () => open({ kind: 'replace', doc: popup.doc }) : undefined}
          onToggleLegalHold={canApprove ? () => open({ kind: 'legalHold', doc: popup.doc }) : undefined}
          onExportAuditPack={
            popup.doc.category === 'COMPLIANCE_REPORT' ? () => exportAuditPack(popup.doc) : undefined
          }
          onDownload={
            popup.doc.status === 'REGULATOR_READY'
              ? () => {
                  close();
                  void download(popup.doc);
                }
              : undefined
          }
        />
      )}

      {popup?.kind === 'verify' && (
        <VerifyDocumentDialog
          doc={popup.doc}
          retentionYears={summary.retentionYears}
          onClose={close}
          onConfirm={(reason) => decide(popup.doc, 'VERIFIED', reason)}
        />
      )}

      {popup?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('permitDocs.rejectTitle', { ref: popup.doc.docId })}
          description={t('permitDocs.rejectText')}
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => decide(popup.doc, 'REJECTED', reason)}
        />
      )}

      {popup?.kind === 'legalHold' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(popup.doc.legalHold?.active ? 'permitDocs.erp.releaseHoldTitle' : 'permitDocs.erp.placeHoldTitle', {
            ref: popup.doc.docId,
          })}
          description={t(
            popup.doc.legalHold?.active ? 'permitDocs.erp.releaseHoldText' : 'permitDocs.erp.placeHoldText',
          )}
          confirmLabel={t(popup.doc.legalHold?.active ? 'permitDocs.erp.releaseHold' : 'permitDocs.erp.placeHold')}
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => toggleHold(popup.doc, reason)}
        />
      )}
    </div>
  );
}
