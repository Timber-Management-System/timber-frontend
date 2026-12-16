'use client';

import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';

import type { GroupByOption, StockGroupSummary } from '../types';
import styles from './StockGroupSummarySection.module.css';

interface StockGroupSummarySectionProps {
  groupBy: GroupByOption;
  onGroupByChange: (option: GroupByOption) => void;
  summaries: StockGroupSummary[];
  isLoading?: boolean;
}

const GROUP_OPTIONS: GroupByOption[] = ['Species', 'Grade', 'Size', 'Location'];

export function StockGroupSummarySection({
  groupBy,
  onGroupByChange,
  summaries,
  isLoading = false,
}: StockGroupSummarySectionProps) {
  return (
    <section className={styles.card} aria-label="Stock Group Summary">
      <div className={styles.header}>
        <h2 className={styles.title}>Stock summary</h2>
        <div className={styles.groupByControls}>
          <span className={styles.groupByLabel}>Group by</span>
          <div className={styles.tabGroup} role="tablist">
            {GROUP_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                role="tab"
                aria-selected={groupBy === opt}
                className={`${styles.tabBtn} ${groupBy === opt ? styles.tabBtnActive : ''}`}
                onClick={() => onGroupByChange(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      <DataTable caption={`Stock by ${groupBy.toLowerCase()}`} minWidth={620} pageSize={false}>
        <thead>
          <tr>
            <th scope="col">{groupBy}</th>
            <th scope="col" className={tableStyles.num}>Items</th>
            <th scope="col" className={tableStyles.num}>Volume (m³)</th>
            <th scope="col" className={tableStyles.num}>% of stock</th>
            <th scope="col" className={tableStyles.num}>Avg age (days)</th>
            <th scope="col" className={tableStyles.num}>Oldest (days)</th>
          </tr>
        </thead>
        <tbody>
          {isLoading
            ? Array.from({ length: 4 }).map((_, idx) => (
                <tr key={`skel-${idx}`}>
                  <td>
                    <div className={styles.skeletonCell} style={{ width: '90px' }} />
                  </td>
                  <td className={tableStyles.num}>
                    <div className={styles.skeletonCell} style={{ width: '40px', marginLeft: 'auto' }} />
                  </td>
                  <td className={tableStyles.num}>
                    <div className={styles.skeletonCell} style={{ width: '50px', marginLeft: 'auto' }} />
                  </td>
                  <td className={tableStyles.num}>
                    <div className={styles.skeletonCell} style={{ width: '45px', marginLeft: 'auto' }} />
                  </td>
                  <td className={tableStyles.num}>
                    <div className={styles.skeletonCell} style={{ width: '35px', marginLeft: 'auto' }} />
                  </td>
                  <td className={tableStyles.num}>
                    <div className={styles.skeletonCell} style={{ width: '40px', marginLeft: 'auto' }} />
                  </td>
                </tr>
              ))
            : summaries.map((row) => (
                <tr key={row.groupKey}>
                  <td className={tableStyles.strong}>{row.groupKey}</td>
                  <td className={tableStyles.num}>{row.itemCount}</td>
                  <td className={tableStyles.num}>{row.volumeM3.toFixed(1)}</td>
                  <td className={tableStyles.num}>{row.percentage}%</td>
                  <td className={tableStyles.num}>{row.avgAgeDays}</td>
                  <td className={tableStyles.num}>
                    <span className={row.oldestAgeDays > 90 ? styles.critAge : ''}>
                      {row.oldestAgeDays}
                    </span>
                  </td>
                </tr>
              ))}
        </tbody>
      </DataTable>
    </section>
  );
}
