'use client';

import { Children, useId, useState, type ReactNode } from 'react';

import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './FilterBar.module.css';
import { Icon } from './Icon';
import { TextField } from './TextField';

/**
 * Search box + filters above a list (the same on every page). Filters apply as soon as they
 * change (no "Apply" button to forget).
 *
 *   <FilterBar search={{ label: t('common.search'), value: q, onChange: setQ, placeholder: t('x.searchHint') }}
 *     activeCount={[status, site].filter(Boolean).length}
 *     onClear={hasFilters ? clear : undefined}
 *     summary={t('ui.showing', { count: rows.length, total: all.length })}>
 *     <SelectField … />
 *   </FilterBar>
 *
 * With more than two filters they fold behind a "Filters (2)" button so the list stays near the
 * top of the screen; `collapsible` forces either way. "Clear filters" appears when `onClear` is
 * passed (pass it only when something is set). A switch child that needs its natural width
 * ("All · Unread · Critical") takes `data-fit="content"`.
 */
export function FilterBar({
  search,
  children,
  onClear,
  clearLabel,
  summary,
  activeCount = 0,
  collapsible,
  actions,
}: {
  search?: { label: string; value: string; onChange: (value: string) => void; placeholder?: string };
  children?: ReactNode;
  /** Pass only when filters are set, so the link appears only when it does something. */
  onClear?: () => void;
  /** Defaults to "Clear filters". */
  clearLabel?: string;
  /** e.g. "Showing 4 of 12", announced to screen readers when it changes. */
  summary?: ReactNode;
  /** How many filters (not counting the search) are set; shown on the Filters button. */
  activeCount?: number;
  collapsible?: boolean;
  /** Buttons at the right end of the bar (e.g. Export CSV). */
  actions?: ReactNode;
}) {
  const t = useT();
  const panelId = useId();
  const filterCount = Children.toArray(children).filter(Boolean).length;
  const folds = (collapsible ?? filterCount > 2) && filterCount > 0;
  const [open, setOpen] = useState(false);
  const showFilters = !folds || open;

  return (
    <div className={styles.bar}>
      <div className={[styles.top, folds ? styles.topFolds : ''].join(' ')}>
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
        {folds && (
          <button
            type="button"
            className={[styles.toggle, activeCount > 0 ? styles.toggleActive : ''].join(' ')}
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name="sliders" size={16} />
            <span>{t('ui.filters')}</span>
            {activeCount > 0 && <span className={styles.count}>{activeCount}</span>}
            <Icon name="chevronDown" size={14} className={open ? styles.chevronOpen : styles.chevron} />
          </button>
        )}
        {!folds && filterCount > 0 && <div className={styles.inline}>{children}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {folds && (
        <div id={panelId} className={styles.panel} hidden={!showFilters}>
          {children}
        </div>
      )}
      <div className={styles.meta}>
        <span className={styles.summary} aria-live="polite">
          {summary}
        </span>
        {onClear && (
          <button type="button" className={styles.clear} onClick={onClear}>
            <Icon name="refresh" size={14} />
            {clearLabel ?? t('ui.clearFilters')}
          </button>
        )}
      </div>
    </div>
  );
}
