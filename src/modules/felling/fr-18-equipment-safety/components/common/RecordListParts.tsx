'use client';

/**
 * Building blocks of each record tab, so the three sections look and behave the same
 * (docs/ux-guidelines.md section 2: StatTiles → FilterBar → DataTable → rule note):
 *   RecordFilterBar   search + filters + "Showing x of y" + Clear filters (shared FilterBar)
 *   RecordListBody    loading / error / empty states around the table
 *   RuleNote          the short rule paragraph under the list
 *   FilterSelect / DateRangeFilter   filter controls (shared SelectField / TextField)
 */
import type { ReactNode } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr18T } from '../../i18n/t';

import styles from './tab.module.css';

export const tabStyles = styles;

// ---------------------------------------------------------------------------------------------
// Main action
// ---------------------------------------------------------------------------------------------

/** What the page header's "New" button calls on the active tab (one primary button per page). */
export interface RecordTabHandle {
  openNew: () => void;
}

// ---------------------------------------------------------------------------------------------
// Search and filters
// ---------------------------------------------------------------------------------------------

interface FilterBarProps {
  searchLabel: string;
  searchPlaceholder: string;
  search: string;
  onSearch: (value: string) => void;
  shown: number;
  total: number;
  /**
   * Every filter value of the tab, search included. "Clear filters" shows only when one is set, and
   * the "Filters (n)" button counts the ones other than the search.
   */
  filters: { search: string };
  onClear: () => void;
  /** The filter selects for this tab. */
  children: ReactNode;
}

export function RecordFilterBar({
  searchLabel,
  searchPlaceholder,
  search,
  onSearch,
  shown,
  total,
  filters,
  onClear,
  children,
}: FilterBarProps) {
  const t = useFr18T();
  const values: Record<string, string> = { ...filters };
  const set = Object.entries(values).filter(([key, value]) => key !== 'search' && value !== '').length;
  return (
    <FilterBar
      search={{ label: searchLabel, value: search, onChange: onSearch, placeholder: searchPlaceholder }}
      // Every tab has three or more filters (passed as one component), so they fold behind
      // "Filters" like on other pages instead of wrapping onto a second row.
      collapsible
      activeCount={set}
      onClear={hasActiveFilters(values) ? onClear : undefined}
      clearLabel={t('common.clearFilters')}
      summary={t('common.showing', { shown, total })}
    >
      {children}
    </FilterBar>
  );
}

interface FilterSelectProps<V extends string> {
  label: string;
  value: V | '';
  options: readonly { value: V; label: string }[];
  onChange: (value: V | '') => void;
}

/** Select with an "All" option first. */
export function FilterSelect<V extends string>({ label, value, options, onChange }: FilterSelectProps<V>) {
  const t = useFr18T();
  return (
    <SelectField
      label={label}
      placeholder={t('common.all')}
      options={[...options]}
      value={value}
      onChange={(event) => onChange(event.target.value as V | '')}
    />
  );
}

interface DateRangeProps {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}

export function DateRangeFilter({ from, to, onChange }: DateRangeProps) {
  const t = useFr18T();
  const rangeError = from && to && from > to ? t('validation.dateRange') : undefined;
  return (
    <>
      <TextField
        label={t('common.dateFrom')}
        type="date"
        value={from}
        max={to || undefined}
        onChange={(event) => onChange({ from: event.target.value, to })}
      />
      <TextField
        label={t('common.dateTo')}
        type="date"
        value={to}
        min={from || undefined}
        error={rangeError}
        onChange={(event) => onChange({ from, to: event.target.value })}
      />
    </>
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
  const t = useFr18T();

  if (loading) return <p className={styles.muted}>{t('common.loading')}</p>;

  if (error) {
    return (
      <Callout tone="crit">
        <p className={styles.calloutText}>{t('common.loadError')}</p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </Callout>
    );
  }

  if (shown > 0) return <>{children}</>;

  return total === 0 ? (
    <EmptyState icon={emptyIcon} title={emptyTitle} text={emptyText} />
  ) : (
    <EmptyState
      icon="search"
      title={noMatchTitle}
      text={noMatchText}
      action={
        <Button variant="secondary" onClick={onClearFilters}>
          {t('common.clearFilters')}
        </Button>
      }
    />
  );
}

/** Short paragraph under the list that says which rule applies, in plain words. */
export function RuleNote({ children }: { children: ReactNode }) {
  return (
    <p className={styles.note}>
      <Icon name="info" size={16} />
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Unique sites from the work orders and records, sorted by name, for the site filter. */
export function siteOptions(rows: { siteRef: string; siteName: string }[]): { value: string; label: string }[] {
  const bySite = new Map<string, string>();
  rows.forEach((r) => bySite.set(r.siteRef, r.siteName));
  return [...bySite].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

/** True when the search box or any filter is set. */
export function hasActiveFilters(filters: Record<string, string>): boolean {
  return Object.values(filters).some((value) => value !== '');
}
