'use client';

import { useState } from 'react';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { useAuditExport } from '../hooks/useAuditExport';
import { useAuditLogs } from '../hooks/useAuditLogs';
import { useAuditSummary } from '../hooks/useAuditSummary';
import type { AuditEntry } from '../types/auditLog';
import { AuditEntryDrawer } from './AuditEntryDrawer';
import { AuditFilterBar } from './AuditFilterBar';
import styles from './AuditLogPage.module.css';
import { AuditLogTable } from './AuditLogTable';
import { AuditPagination } from './AuditPagination';
import { AuditSummaryCards } from './AuditSummaryCards';
import { DownloadIcon } from './DownloadIcon';

export function AuditLogPage() {
  const t = useT();
  const { filters, page, totalPages, data, isLoading, hasError, applyFilters, clearFilters, goToPage, retry } =
    useAuditLogs();
  const { summary, isLoading: isSummaryLoading } = useAuditSummary(filters);
  const { exportCsv, isExporting, exportError } = useAuditExport(filters);
  const [selected, setSelected] = useState<AuditEntry | null>(null);
  const isPageOutOfRange = !isLoading && data !== null && data.totalItems > 0 && data.items.length === 0;

  return (
    <section className={styles.view} aria-label={t('auditLog.title')}>
      <PageHeader
        breadcrumb={[
          { label: t('auditLog.breadcrumb.administration') },
          { label: t('auditLog.title') },
        ]}
        title={t('auditLog.title')}
        description={t('auditLog.subtitle')}
        actions={
          <div className={styles.headerActions}>
            {exportError && (
              <p className={styles.exportError} role="alert">
                {t('auditLog.exportError')}
              </p>
            )}
            <Button variant="primary" rightIcon={<DownloadIcon />} loading={isExporting} onClick={exportCsv}>
              {t('auditLog.exportCsv')}
            </Button>
          </div>
        }
      />

      <AuditSummaryCards summary={summary} isLoading={isSummaryLoading} />

      <AuditFilterBar filters={filters} onApply={applyFilters} onClear={clearFilters} />

      {isPageOutOfRange ? (
        <div className={styles.notice}>
          <p>{t('auditLog.outOfRange', { pages: totalPages })}</p>
          <Button variant="secondary" onClick={() => goToPage(totalPages)}>
            {t('auditLog.lastPage')}
          </Button>
        </div>
      ) : (
        <AuditLogTable
          items={data?.items ?? null}
          isLoading={isLoading}
          hasError={hasError}
          onRetry={retry}
          onView={setSelected}
        />
      )}

      {data && !isPageOutOfRange && (
        <AuditPagination
          page={page}
          totalPages={totalPages}
          pageSize={data.pageSize}
          totalItems={data.totalItems}
          onPageChange={goToPage}
        />
      )}

      <AuditEntryDrawer entry={selected} onClose={() => setSelected(null)} />
    </section>
  );
}