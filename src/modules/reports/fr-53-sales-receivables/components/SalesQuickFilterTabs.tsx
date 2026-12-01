'use client';

import type { FilterTab } from '../types/salesReport.types';
import styles from './SalesQuickFilterTabs.module.css';

interface SalesQuickFilterTabsProps {
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  counts: {
    all: number;
    unpaid: number;
    overdue: number;
    paid: number;
  };
}

export function SalesQuickFilterTabs({
  activeTab,
  onTabChange,
  counts,
}: SalesQuickFilterTabsProps) {
  return (
    <div className={styles.tabsWrapper} role="tablist" aria-label="Receivables status filter">
      <span className={styles.label}>Filters</span>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'ALL'}
        className={`${styles.tab} ${activeTab === 'ALL' ? styles.tabActive : ''}`}
        onClick={() => onTabChange('ALL')}
      >
        All ({counts.all})
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'UNPAID'}
        className={`${styles.tab} ${activeTab === 'UNPAID' ? styles.tabActive : ''}`}
        onClick={() => onTabChange('UNPAID')}
      >
        Unpaid ({counts.unpaid})
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'OVERDUE'}
        className={`${styles.tab} ${activeTab === 'OVERDUE' ? styles.tabActive : ''}`}
        onClick={() => onTabChange('OVERDUE')}
      >
        Overdue ({counts.overdue})
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'PAID'}
        className={`${styles.tab} ${activeTab === 'PAID' ? styles.tabActive : ''}`}
        onClick={() => onTabChange('PAID')}
      >
        Paid ({counts.paid})
      </button>
    </div>
  );
}
