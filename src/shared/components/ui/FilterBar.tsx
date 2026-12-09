import type { ReactNode } from 'react';

import styles from './FilterBar.module.css';
import { TextField } from './TextField';

/**
 * Search box + filters above a list. Filters apply as soon as they change (no "Apply" button to forget).
 *
 *   <FilterBar search={{ label: t('common.search'), value: q, onChange: setQ, placeholder: t('x.searchHint') }}
 *     onClear={hasFilters ? clear : undefined} clearLabel={t('ui.clearFilters')}
 *     summary={t('ui.showing', { count: rows.length, total: all.length })}>
 *     <SelectField … />
 *   </FilterBar>
 */
export function FilterBar({
  search,
  children,
  onClear,
  clearLabel,
  summary,
}: {
  search?: { label: string; value: string; onChange: (value: string) => void; placeholder?: string };
  children?: ReactNode;
  /** Pass only when filters are set, so the link appears only when it does something. */
  onClear?: () => void;
  clearLabel?: string;
  /** e.g. "Showing 4 of 12", announced to screen readers when it changes. */
  summary?: ReactNode;
}) {
  return (
    <div className={styles.bar}>
      <div className={styles.fields}>
        {search && (
          <TextField
            className={styles.search}
            label={search.label}
            type="search"
            icon="search"
            value={search.value}
            placeholder={search.placeholder}
            onChange={(e) => search.onChange(e.target.value)}
          />
        )}
        {children}
      </div>
      <div className={styles.meta}>
        <span className={styles.summary} aria-live="polite">
          {summary}
        </span>
        {onClear && clearLabel && (
          <button type="button" className={styles.clear} onClick={onClear}>
            {clearLabel}
          </button>
        )}
      </div>
    </div>
  );
}
