import type { KeyboardEvent } from 'react';

import type { StockCategory } from '../types';
import { formatQuantity } from '../utils/stock-helpers';

import styles from '../styles/stock-overview.module.css';

const TABS: { id: StockCategory; label: string }[] = [
  { id: 'ALL', label: 'All Stock' },
  { id: 'RAW_LOG', label: 'Raw Logs' },
  { id: 'WORK_IN_PROGRESS', label: 'Work-in-Progress' },
  { id: 'FINISHED_TIMBER', label: 'Finished Timber' },
];

export const STOCK_PANEL_ID = 'stock-table-panel';

export interface StockCategoryTabsProps {
  active: StockCategory;
  counts: Record<StockCategory, number>;
  onChange: (category: StockCategory) => void;
}

export function StockCategoryTabs({ active, counts, onChange }: StockCategoryTabsProps) {
  /** Arrow keys / Home / End move between tabs, as for any ARIA tab list. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = TABS.findIndex((tab) => tab.id === active);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    event.preventDefault();
    onChange(TABS[next].id);
    document.getElementById(`stock-tab-${TABS[next].id}`)?.focus();
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label="Stock categories" onKeyDown={handleKeyDown}>
      {TABS.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            id={`stock-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={STOCK_PANEL_ID}
            tabIndex={selected ? 0 : -1}
            className={`${styles.tab} ${selected ? styles.tabActive : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
            <span className={styles.tabCount}>{formatQuantity(counts[tab.id])}</span>
          </button>
        );
      })}
    </div>
  );
}
