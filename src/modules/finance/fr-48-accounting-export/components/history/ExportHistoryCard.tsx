'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportRun, ExportRunStatus } from '../../types/accounting-export.types';
import styles from '../AccountingExportPage.module.css';
import { formatRunTimestamp, runStatusTone } from '../status';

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

  const filtered = filter === 'ALL' ? runs : runs.filter((r) => r.status === filter);

  const filterButtons: { key: HistoryFilter; label: string }[] = [
    { key: 'ALL', label: t('accountingExport.history.filterAll') },
    { key: 'SUCCESS', label: t('accountingExport.history.filterSuccess') },
    { key: 'FAILED', label: t('accountingExport.history.filterFailed') },
  ];

  function handleFilterChange(next: HistoryFilter) {
    setFilter(next);
  }

  return (
    <Card title={t('accountingExport.history.title')}>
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

      <DataTable
        caption={t('accountingExport.history.title')}
        minWidth={300}
        pageSize={PAGE_SIZE}
        empty={<EmptyState icon="file" title={t('accountingExport.history.empty')} />}
      >
        <thead>
          <tr>
            <th scope="col">{t('accountingExport.history.colRun')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('accountingExport.history.colRecords')}
            </th>
            <th scope="col">{t('accountingExport.history.colStatus')}</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((run) => (
            <tr key={run.id}>
              <td>
                <button
                  type="button"
                  className={`${tableStyles.ref} ${tableStyles.mono}`}
                  aria-label={t('accountingExport.history.openRunAria', { ref: run.reference })}
                  onClick={() => onSelectRun(run.id)}
                >
                  {run.reference}
                </button>
                <span className={tableStyles.sub}>{formatRunTimestamp(run.ranAt, locale)}</span>
              </td>
              <td className={tableStyles.num}>{run.recordCount === null ? '-' : run.recordCount.toLocaleString()}</td>
              <td>
                <Badge tone={runStatusTone(run.status)}>{t(`accountingExport.history.status.${run.status}`)}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </Card>
  );
}
