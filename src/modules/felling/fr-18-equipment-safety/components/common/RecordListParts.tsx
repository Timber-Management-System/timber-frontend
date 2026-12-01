'use client';

/**
 * Building blocks of each record tab, so the three sections look and behave the same:
 *   SummaryCards / SummaryCard   the figures row above the list
 *   RecordToolbar                search + Filters toggle + main "New" button
 *   RecordListBody               loading / error / empty / "showing x of y" states around the table
 *   FilterSelect / DateRangeFilter / FilterPanel   the filter controls
 */
import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon, type IconName } from '@/shared/components/ui/Icon';

import { t } from '../../i18n/t';

import { describedBy, fieldStyles, FormField } from './FormField';
import styles from './tab.module.css';

export const tabStyles = styles;

// ---------------------------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------------------------

export function SummaryCards({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className={styles.summary} aria-label={label}>
      {children}
    </ul>
  );
}

export function SummaryCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: IconName;
  label: string;
  value: string;
  tone?: 'warn' | 'crit';
}) {
  return (
    <li className={`${styles.summaryCard} ${tone ? styles[tone] : ''}`}>
      <span className={styles.summaryIcon}>
        <Icon name={icon} size={20} />
      </span>
      <span>
        <span className={styles.summaryValue}>{value}</span>
        <span className={styles.summaryLabel}>{label}</span>
      </span>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------
// Toolbar
// ---------------------------------------------------------------------------------------------

interface ToolbarProps {
  idPrefix: string;
  searchLabel: string;
  searchPlaceholder: string;
  search: string;
  onSearch: (value: string) => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
  /** Main action; omitted for roles that cannot create. */
  newLabel?: string;
  newIcon?: IconName;
  onNew?: () => void;
}

export function RecordToolbar({
  idPrefix,
  searchLabel,
  searchPlaceholder,
  search,
  onSearch,
  filtersOpen,
  onToggleFilters,
  activeFilterCount,
  newLabel,
  newIcon = 'plus',
  onNew,
}: ToolbarProps) {
  const searchId = `${idPrefix}-search`;
  return (
    <div className={styles.toolbar}>
      <div className={styles.search}>
        <label htmlFor={searchId} className={styles.srOnly}>
          {searchLabel}
        </label>
        <span className={styles.searchIcon} aria-hidden="true">
          <Icon name="search" size={16} />
        </span>
        <input
          id={searchId}
          type="search"
          className={`${fieldStyles.control} ${styles.searchInput}`}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>
      <Button
        variant="secondary"
        leftIcon={<Icon name="sliders" />}
        aria-expanded={filtersOpen}
        aria-controls={`${idPrefix}-filters`}
        onClick={onToggleFilters}
      >
        {filtersOpen ? t('common.hideFilters') : t('common.filters')}
        {activeFilterCount > 0 && <span className={styles.count}>{activeFilterCount}</span>}
      </Button>
      {newLabel && onNew && (
        <Button leftIcon={<Icon name={newIcon} />} onClick={onNew} className={styles.newButton}>
          {newLabel}
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// List states
// ---------------------------------------------------------------------------------------------

interface ListBodyProps {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  shown: number;
  total: number;
  emptyIcon?: IconName;
  emptyTitle: string;
  emptyText: string;
  noMatchTitle: string;
  noMatchText: string;
  onClearFilters: () => void;
  /** The table, rendered only when there is something to show. */
  children: ReactNode;
}

export function RecordListBody({
  loading,
  error,
  onRetry,
  shown,
  total,
  emptyIcon = 'clipboard',
  emptyTitle,
  emptyText,
  noMatchTitle,
  noMatchText,
  onClearFilters,
  children,
}: ListBodyProps) {
  if (loading) return <p className={styles.muted}>{t('common.loading')}</p>;

  if (error) {
    return (
      <div role="alert" className={styles.state}>
        <p>{t('common.loadError')}</p>
        <Button variant="secondary" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  return (
    <>
      <p className={styles.muted} aria-live="polite">
        {t('common.showing', { shown, total })}
      </p>
      {shown > 0 ? (
        children
      ) : (
        <div className={styles.state}>
          <Icon name={emptyIcon} size={28} />
          <p className={styles.stateTitle}>{total === 0 ? emptyTitle : noMatchTitle}</p>
          <p className={styles.muted}>{total === 0 ? emptyText : noMatchText}</p>
          {total > 0 && (
            <Button variant="secondary" onClick={onClearFilters}>
              {t('common.clearFilters')}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------------------------

export function FilterPanel({ id, onClear, children }: { id: string; onClear: () => void; children: ReactNode }) {
  return (
    <div id={id} className={styles.filters} role="group" aria-label={t('common.filters')}>
      {children}
      <div className={styles.filterActions}>
        <Button variant="ghost" onClick={onClear}>
          {t('common.clearFilters')}
        </Button>
      </div>
    </div>
  );
}

interface FilterSelectProps<V extends string> {
  id: string;
  label: string;
  value: V | '';
  options: readonly { value: V; label: string }[];
  onChange: (value: V | '') => void;
}

/** Select with an "All" option first. */
export function FilterSelect<V extends string>({ id, label, value, options, onChange }: FilterSelectProps<V>) {
  return (
    <FormField htmlFor={id} label={label}>
      <select
        id={id}
        className={fieldStyles.control}
        value={value}
        onChange={(event) => onChange(event.target.value as V | '')}
      >
        <option value="">{t('common.all')}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

interface DateRangeProps {
  idPrefix: string;
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}

export function DateRangeFilter({ idPrefix, from, to, onChange }: DateRangeProps) {
  const fromId = `${idPrefix}-from`;
  const toId = `${idPrefix}-to`;
  const rangeError = from && to && from > to ? { key: 'validation.dateRange' } : undefined;
  const aria = {
    'aria-invalid': Boolean(rangeError),
    'aria-describedby': describedBy(toId, { error: Boolean(rangeError) }),
  };
  return (
    <>
      <FormField htmlFor={fromId} label={t('common.dateFrom')}>
        <input
          id={fromId}
          type="date"
          className={fieldStyles.control}
          value={from}
          onChange={(event) => onChange({ from: event.target.value, to })}
          {...aria}
        />
      </FormField>
      <FormField htmlFor={toId} label={t('common.dateTo')} error={rangeError}>
        <input
          id={toId}
          type="date"
          className={fieldStyles.control}
          value={to}
          onChange={(event) => onChange({ from, to: event.target.value })}
          {...aria}
        />
      </FormField>
    </>
  );
}

/** Unique sites from the work orders and records, sorted by name, for the site filter. */
export function siteOptions(rows: { siteRef: string; siteName: string }[]): { value: string; label: string }[] {
  const bySite = new Map<string, string>();
  rows.forEach((r) => bySite.set(r.siteRef, r.siteName));
  return [...bySite].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

/** Number of filters in use, not counting the search box. */
export function countActiveFilters(filters: Record<string, string>): number {
  return Object.entries(filters).filter(([key, value]) => key !== 'search' && value !== '').length;
}
