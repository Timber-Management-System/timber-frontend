'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportRun, ExportRunStatus } from '../../types/accounting-export.types';
import mobileStyles from '../AccountingExportMobile.module.css';
import styles from '../AccountingExportPage.module.css';
import { formatRunTimestamp, runStatusTone } from '../status';
import { TablePagination } from '../TablePagination';

type HistoryFilter = 'ALL' | ExportRunStatus;

const PAGE_SIZE = 5;

export interface ExportHistoryCardProps {
  runs: ExportRun[];
  onSelectRun: (runId: string) => void;
}

export function ExportHistoryCard({ runs, onSelectRun }: ExportHistoryCardProps) {
  const t = useT();
  const locale = useLocale();
  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [page, setPage] = useState(1);

  const filtered = filter === 'ALL' ? runs : runs.filter((r) => r.status === filter);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const filterButtons: { key: HistoryFilter; label: string }[] = [
    { key: 'ALL', label: t('accountingExport.history.filterAll') },
    { key: 'SUCCESS', label: t('accountingExport.history.filterSuccess') },
    { key: 'FAILED', label: t('accountingExport.history.filterFailed') },
  ];

  function handleFilterChange(next: HistoryFilter) {
    setFilter(next);
    setPage(1);
  }

  return (
    <Card title={t('accountingExport.history.title')} flush>
      <div className={styles.historyToolbar}>
        <div className={styles.filterGroup} role="group" aria-label={t('accountingExport.history.filterAria')}>
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={filter === btn.key ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={filter === btn.key}
              onClick={() => handleFilterChange(btn.key)}
            >
              {btn.label}
            </Button>
          ))}
        </div>
      </div>

      {pageItems.length === 0 ? (
        <p className={styles.emptyState}>{t('accountingExport.history.empty')}</p>
      ) : (
        <>
          <div className={`${styles.tableWrap} ${mobileStyles.desktopOnly}`}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('accountingExport.history.colRun')}</th>
                  <th className={styles.numCol}>{t('accountingExport.history.colRecords')}</th>
                  <th>{t('accountingExport.history.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((run) => (
                  <tr key={run.id} className={styles.clickableRow} onClick={() => onSelectRun(run.id)}>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={styles.runTrigger}
                        aria-label={t('accountingExport.history.openRunAria', { ref: run.reference })}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectRun(run.id);
                        }}
                      >
                        <span className={styles.runMeta}>
                          <span className={styles.monoCode}>{run.reference}</span>
                          <span className={styles.runTime}>{formatRunTimestamp(run.ranAt, locale)}</span>
                        </span>
                      </Button>
                    </td>
                    <td className={styles.numCol}>
                      <span className={styles.tabularNum}>
                        {run.recordCount === null ? '—' : run.recordCount.toLocaleString()}
                      </span>
                    </td>
                    <td>
                      <Badge tone={runStatusTone(run.status)}>
                        {t(`accountingExport.history.status.${run.status}`)}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className={`${mobileStyles.mobileList} ${mobileStyles.mobileOnly}`}>
            {pageItems.map((run) => (
              <li
                key={run.id}
                className={`${mobileStyles.mobileItem} ${mobileStyles.mobileClickable}`}
                onClick={() => onSelectRun(run.id)}
              >
                <div className={mobileStyles.mobileTopRow}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={mobileStyles.mobileRunTrigger}
                    aria-label={t('accountingExport.history.openRunAria', { ref: run.reference })}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRun(run.id);
                    }}
                  >
                    {run.reference}
                  </Button>
                  <Badge tone={runStatusTone(run.status)}>
                    {t(`accountingExport.history.status.${run.status}`)}
                  </Badge>
                </div>
                <div className={mobileStyles.mobileMetaRow}>
                  <span>{formatRunTimestamp(run.ranAt, locale)}</span>
                  <span className={mobileStyles.mobileRecords}>
                    {t('accountingExport.history.colRecords')}:{' '}
                    {run.recordCount === null ? '—' : run.recordCount.toLocaleString()}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <TablePagination
        ariaLabel={t('accountingExport.history.paginationAria')}
        page={currentPage}
        pageSize={PAGE_SIZE}
        totalItems={filtered.length}
        onPageChange={setPage}
      />
    </Card>
  );
}