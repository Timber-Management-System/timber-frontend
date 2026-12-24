'use client';

/** S-02.7 Permit documents & compliance reports (FR-09, BR-06, BR-09). */
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TabPanel, Tabs } from '@/shared/components/ui/Tabs';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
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
import { UploadDocumentDialog } from './UploadDocumentDialog';
import { VerifyDocumentDialog } from './VerifyDocumentDialog';

const AREA: Area = 'licences-permits';
const NO_FILTERS: DocFilters = { category: 'ALL', status: '', format: '', search: '', onlySlaOverdue: false };
const TABS: DocFilters['category'][] = ['ALL', ...UPLOAD_CATEGORIES];
const READINESS: PermitReadinessStatus[] = ['MISSING', 'EXPIRED', 'PENDING', 'COMPLIANT'];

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
  const [readinessFilter, setReadinessFilter] = useState<PermitReadinessStatus | 'ALL' | 'ACTION'>('ACTION');
  const [filters, setFilters] = useState<DocFilters>(NO_FILTERS);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);
  // The open document (and its tab) is in the address, so Back closes it instead of leaving the page.
  const [viewId, setViewId] = useUrlParam('doc');
  const [viewTab, setViewTab] = useState<'preview' | 'details'>('preview');

  useEffect(() => {
    let cancelled = false;
    listLinkablePermits()
      .then((list) => {
        if (!cancelled) setPermits(list);
      })
      .catch(() => {
        // Non-blocking: the readiness card stays hidden if permits fail to load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => summarize(docs), [docs]);
  const readiness = useMemo(() => computePermitReadiness(permits, docs), [permits, docs]);
  const readinessCount = (s: PermitReadinessStatus) => readiness.filter((r) => r.status === s).length;
  const needsAction = readiness.filter((r) => r.status !== 'COMPLIANT');
  const readinessShown =
    readinessFilter === 'ALL'
      ? readiness
      : readinessFilter === 'ACTION'
        ? needsAction
        : readiness.filter((r) => r.status === readinessFilter);

  const rows = useMemo(() => filterDocuments(docs, filters), [docs, filters]);
  const viewing = docs.find((d) => d.id === viewId) ?? null;

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage(null);
    setPopup(next);
  };
  const openDoc = (doc: PermitDocument, tab: 'preview' | 'details') => {
    setMessage(null);
    setViewTab(tab);
    setViewId(doc.id);
  };
  const setFilter = (patch: Partial<DocFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const activeFilters = [filters.status, filters.format, filters.search.trim(), filters.onlySlaOverdue].filter(
    Boolean,
  ).length;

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
    setMessage(null);
    try {
      const columns = [
        'docId',
        'title',
        'file',
        'linked',
        'linkedNote',
        'category',
        'status',
        'uploaded',
        'retainUntil',
      ].map((k) => t(`permitDocs.csv.${k}`));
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
    if (doc.category === 'COMPLIANCE_REPORT') return t('permitDocs.allActivePermits', { n: doc.linkedCount ?? 0 });
    return (
      <>
        <span className={styles.mono}>{doc.linkedRef}</span>
        {doc.linkedNote && <span className={styles.sub}>{doc.linkedNote}</span>}
      </>
    );
  }

  function rowActions(doc: PermitDocument): RowMenuItem[] {
    const isOwnUpload = Boolean(user?.fullName && doc.uploadedBy === user.fullName);
    const items: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => openDoc(doc, 'preview') },
      { label: t('permitDocs.audit'), icon: 'clipboard', onSelect: () => openDoc(doc, 'details') },
    ];
    if (doc.status === 'REGULATOR_READY') {
      items.push({ label: t('permitDocs.download'), icon: 'download', onSelect: () => void download(doc) });
    }
    if (doc.status === 'PENDING_REVIEW' && canApprove && !isOwnUpload) {
      items.push({ label: t('permitDocs.verify'), icon: 'check', onSelect: () => open({ kind: 'verify', doc }) });
    }
    return items;
  }

  const by = summary.verifiedByCategory;

  return (
    <PageBody>
      <PageHeader
        title={t('permitDocs.title')}
        description={t('permitDocs.description', { years: summary.retentionYears })}
        actions={
          canCreate && (
            <div className={styles.headerActions}>
              <Button variant="primary" leftIcon={<Icon name="clipboard" />} onClick={() => open({ kind: 'report' })}>
                {t('permitDocs.generate')}
              </Button>
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'upload' })}>
                {t('permitDocs.upload.button')}
              </Button>
            </div>
          )
        }
      />

      <div className={styles.stack}>
        {message && (
          <div aria-live="polite">
            <Callout tone={message.tone}>{message.text}</Callout>
          </div>
        )}

        <StatTiles
          label={t('permitDocs.cards.label')}
          tiles={[
            {
              id: 'verified',
              icon: 'file',
              label: t('permitDocs.cards.verifiedScans'),
              value: loading ? '–' : summary.verified,
              hint: t('permitDocs.cards.byCategory', {
                licences: by.COMPANY_LICENCE,
                felling: by.FELLING_PERMIT,
                transport: by.TRANSPORT_PERMIT,
              }),
              tone: 'ok',
            },
            {
              id: 'pending',
              icon: 'clock',
              label: t('permitDocs.cards.pending'),
              value: loading ? '–' : summary.pending,
              hint:
                summary.overdueSla > 0
                  ? t('permitDocs.cards.pendingSlaHint', { n: summary.overdueSla })
                  : t('permitDocs.cards.pendingHint'),
              tone: summary.overdueSla > 0 ? 'crit' : summary.pending > 0 ? 'warn' : 'ok',
              onClick: () => setFilter({ status: filters.status === 'PENDING_REVIEW' ? '' : 'PENDING_REVIEW' }),
              active: filters.status === 'PENDING_REVIEW',
            },
            {
              id: 'reports',
              icon: 'clipboard',
              label: t('permitDocs.cards.reports'),
              value: loading ? '–' : summary.reports,
              hint: t('permitDocs.cards.reportsHint'),
            },
            {
              id: 'retention',
              icon: 'lock',
              label: t('permitDocs.cards.retention'),
              value: t('permitDocs.cards.years', { n: summary.retentionYears }),
              hint:
                summary.legalHolds > 0
                  ? t('permitDocs.cards.retentionHoldHint', { n: summary.legalHolds })
                  : t('permitDocs.cards.retentionHint'),
            },
          ]}
        />

        {readiness.length > 0 && (
          <Card icon="shield" title={t('permitDocs.erp.readinessTitle')} subtitle={t('permitDocs.erp.readinessText')}>
            <p className={styles.readinessScore}>
              {t('permitDocs.erp.readinessStats', { compliant: readinessCount('COMPLIANT'), total: readiness.length })}
            </p>
            <div className={styles.readinessChips} role="group" aria-label={t('permitDocs.erp.readinessFilter')}>
              {(['ACTION', ...READINESS, 'ALL'] as const).map((key) => {
                const n =
                  key === 'ALL' ? readiness.length : key === 'ACTION' ? needsAction.length : readinessCount(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={readinessFilter === key}
                    className={`${styles.chip} ${readinessFilter === key ? styles.chipActive : ''}`}
                    onClick={() => setReadinessFilter(key)}
                  >
                    {key === 'ALL' || key === 'ACTION'
                      ? t(`permitDocs.erp.readinessShow.${key}`)
                      : t(`permitDocs.erp.readiness.${key}`)}{' '}
                    ({n})
                  </button>
                );
              })}
            </div>
            {readinessShown.length === 0 ? (
              <p className={styles.sub}>{t('permitDocs.erp.readinessAllGood')}</p>
            ) : (
              <ul className={styles.readinessGrid}>
                {readinessShown.map(({ permit, status, verifiedCount, pendingCount }) => (
                  <li key={permit.ref} className={styles.readinessItem}>
                    <div>
                      <span className={styles.mono}>{permit.ref}</span>
                      <span className={styles.sub}>{permit.note}</span>
                      <span className={styles.sub}>{t(`permitDocs.erp.readinessHint.${status}`)}</span>
                    </div>
                    <div className={styles.readinessRight}>
                      <Badge tone={READINESS_TONE[status]}>{t(`permitDocs.erp.readiness.${status}`)}</Badge>
                      <span className={styles.sub}>
                        {t('permitDocs.erp.docCounts', { verified: verifiedCount, pending: pendingCount })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        <Tabs<DocFilters['category']>
          idPrefix="permit-docs"
          label={t('permitDocs.categoryFilter')}
          value={filters.category}
          onChange={(category) => setFilter({ category })}
          tabs={TABS.map((tab) => ({
            id: tab,
            label: t(`permitDocs.tabs.${tab}`),
            count: tab === 'ALL' ? docs.length : docs.filter((d) => d.category === tab).length,
          }))}
        />

        <TabPanel idPrefix="permit-docs" id={filters.category}>
          <div className={styles.stack}>
            <FilterBar
              search={{
                label: t('common.search'),
                value: filters.search,
                onChange: (search) => setFilter({ search }),
                placeholder: t('permitDocs.searchPlaceholder'),
              }}
              activeCount={activeFilters}
              onClear={activeFilters ? () => setFilters((f) => ({ ...NO_FILTERS, category: f.category })) : undefined}
              summary={t('ui.showing', { count: rows.length, total: docs.length })}
            >
              <SelectField
                label={t('permitDocs.field.status')}
                value={filters.status}
                onChange={(e) => setFilter({ status: e.target.value as DocFilters['status'] })}
                options={[
                  { value: '', label: t('permitDocs.allDocuments') },
                  ...STATUSES.map((s) => ({ value: s, label: t(statusKey(s)) })),
                ]}
              />
              <SelectField
                label={t('permitDocs.field.docType')}
                value={filters.format}
                onChange={(e) => setFilter({ format: e.target.value as DocFilters['format'] })}
                options={[
                  { value: '', label: t('permitDocs.allFormats') },
                  { value: 'PDF', label: t('permitDocs.format.PDF') },
                  { value: 'IMAGE', label: t('permitDocs.format.IMAGE') },
                ]}
              />
              <SelectField
                label={t('permitDocs.erp.slaLabel')}
                value={filters.onlySlaOverdue ? 'overdue' : ''}
                onChange={(e) => setFilter({ onlySlaOverdue: e.target.value === 'overdue' })}
                options={[
                  { value: '', label: t('permitDocs.allDocuments') },
                  { value: 'overdue', label: t('permitDocs.erp.slaFilter', { n: summary.overdueSla }) },
                ]}
              />
            </FilterBar>

            {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
            {loading ? (
              <p role="status">{t('common.loading')}</p>
            ) : rows.length === 0 ? (
              <EmptyState
                icon="file"
                title={docs.length === 0 ? t('common.noRecords') : t('ui.noMatch')}
                text={t('ui.noMatchHint')}
              />
            ) : (
              <DataTable caption={t('permitDocs.title')} minWidth={980}>
                <thead>
                  <tr>
                    <th scope="col">{t('permitDocs.field.docId')}</th>
                    <th scope="col">{t('permitDocs.field.titleFile')}</th>
                    <th scope="col">{t('permitDocs.field.linked')}</th>
                    <th scope="col">{t('permitDocs.field.category')}</th>
                    <th scope="col">{t('permitDocs.field.uploaded')}</th>
                    <th scope="col">{t('permitDocs.field.retentionStatus')}</th>
                    <th scope="col" className={tableStyles.actions}>
                      <span className="sr-only">{t('common.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((doc) => {
                    const overdue = isSlaOverdue(doc);
                    return (
                      <tr key={doc.id} className={overdue ? tableStyles.rowWarn : undefined}>
                        <td>
                          <button type="button" className={styles.ref} onClick={() => openDoc(doc, 'preview')}>
                            {doc.docId}
                          </button>
                          <span className={styles.sub}>v{doc.version}.0</span>
                        </td>
                        <td>
                          <span className={styles.docTitle}>{doc.title}</span>
                          <span className={styles.sub}>
                            {doc.fileName} ({formatFileSize(doc.fileSize)})
                          </span>
                        </td>
                        <td>{linked(doc)}</td>
                        <td>{t(categoryKey(doc.category))}</td>
                        <td>
                          {formatDate(doc.uploadedAt, locale)}
                          <span className={styles.sub}>{doc.uploadedBy}</span>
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
                        <td className={tableStyles.actions}>
                          <RowMenu label={t('common.moreActions', { name: doc.docId })} items={rowActions(doc)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            )}
          </div>
        </TabPanel>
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

      {viewing && !popup && (
        <DocumentDetailsDialog
          key={`${viewing.id}-${viewTab}`}
          doc={viewing}
          allDocs={docs}
          currentUser={actor.actor}
          initialTab={viewTab}
          onClose={() => setViewId(null)}
          onVerify={canApprove ? () => open({ kind: 'verify', doc: viewing }) : undefined}
          onReject={canApprove ? () => open({ kind: 'reject', doc: viewing }) : undefined}
          onReplace={canCreate ? () => open({ kind: 'replace', doc: viewing }) : undefined}
          onToggleLegalHold={canApprove ? () => open({ kind: 'legalHold', doc: viewing }) : undefined}
          onExportAuditPack={viewing.category === 'COMPLIANCE_REPORT' ? () => exportAuditPack(viewing) : undefined}
          onDownload={
            viewing.status === 'REGULATOR_READY'
              ? () => {
                  setViewId(null);
                  void download(viewing);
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
    </PageBody>
  );
}
