import type { KeyboardEvent } from 'react';

import type { StockCategory } from '../types';
import { formatQuantity } from '../utils/stock-helpers';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import styles from '../styles/stock-overview.module.css';

const TABS: StockCategory[] = ['ALL', 'RAW_LOG', 'WORK_IN_PROGRESS', 'FINISHED_TIMBER'];

export const STOCK_PANEL_ID = 'stock-table-panel';

export interface StockCategoryTabsProps {
  active: StockCategory;
  counts: Record<StockCategory, number>;
  onChange: (category: StockCategory) => void;
}

export function StockCategoryTabs({ active, counts, onChange }: StockCategoryTabsProps) {
  const t = useT();
  /** Arrow keys / Home / End move between tabs, as for any ARIA tab list. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = TABS.findIndex((tab) => tab === active);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    event.preventDefault();
    onChange(TABS[next]);
    document.getElementById(`stock-tab-${TABS[next]}`)?.focus();
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={t('stockOverview.tabs.aria')} onKeyDown={handleKeyDown}>
      {TABS.map((tab) => {
        const selected = tab === active;
        return (
          <button
            key={tab}
            id={`stock-tab-${tab}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={STOCK_PANEL_ID}
            tabIndex={selected ? 0 : -1}
            className={`${styles.tab} ${selected ? styles.tabActive : ''}`}
            onClick={() => onChange(tab)}
          >
            {t(`stockOverview.tabs.${tab}`)}
            <span className={styles.tabCount}>{formatQuantity(counts[tab])}</span>
          </button>
        );
      })}
    </div>
  );
}
