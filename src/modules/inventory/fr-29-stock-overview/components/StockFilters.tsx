import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import type { StockFilters as Filters, StockGrade, StockLocation, StockStatus, StockType } from '../types';
import {
  STOCK_GRADE_LABELS,
  STOCK_GRADES,
  STOCK_STATUS_LABELS,
  STOCK_STATUSES,
  STOCK_TYPE_LABELS,
  STOCK_TYPES,
} from '../utils/stock-helpers';

import { StockIcon } from './StockIcons';
import styles from '../styles/stock-overview.module.css';

export interface StockFiltersProps {
  /** Applied filters; only `search` is edited live from here. */
  filters: Filters;
  /** Select-box values waiting for "Apply Filters". */
  draft: Filters;
  species: string[];
  locations: StockLocation[];
  onSearch: (value: string) => void;
  onDraftChange: <K extends keyof Filters>(key: K, value: Filters[K]) => void;
  onApply: () => void;
  onReset: () => void;
}

export function StockFilters({
  filters,
  draft,
  species,
  locations,
  onSearch,
  onDraftChange,
  onApply,
  onReset,
}: StockFiltersProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit} aria-labelledby="stock-filter-title">
      <div className={styles.panelHead}>
        <h2 id="stock-filter-title" className={styles.panelTitle}>
          <StockIcon name="funnel" size={16} /> 
          Filter records
        </h2>
        <p className={styles.panelHint}>Refine the records shown below</p>
      </div>

      <div className={styles.filterGrid}>
        <div className={`${styles.field} ${styles.filterSearch}`}>
          <label htmlFor="stock-search" className={styles.fieldLabel}>
            Item Code / Batch ID
          </label>
          <div className={styles.searchBox}>
            <Icon name="search" size={16} />
            <input
              id="stock-search"
              type="search"
              className={styles.searchInput}
              value={filters.search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search item or batch..."
              autoComplete="off"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-type" className={styles.fieldLabel}>
            Stock Type
          </label>
          <select
            id="stock-type"
            className={styles.control}
            value={draft.type}
            onChange={(event) => onDraftChange('type', event.target.value as StockType | 'ALL')}
          >
            <option value="ALL">All stock types</option>
            {STOCK_TYPES.map((type) => (
              <option key={type} value={type}>
                {STOCK_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-species" className={styles.fieldLabel}>
            Species
          </label>
          <select
            id="stock-species"
            className={styles.control}
            value={draft.species}
            onChange={(event) => onDraftChange('species', event.target.value)}
          >
            <option value="ALL">All species</option>
            {species.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-grade" className={styles.fieldLabel}>
            Grade
          </label>
          <select
            id="stock-grade"
            className={styles.control}
            value={draft.grade}
            onChange={(event) => onDraftChange('grade', event.target.value as StockGrade | 'ALL')}
          >
            <option value="ALL">All grades</option>
            {STOCK_GRADES.map((grade) => (
              <option key={grade} value={grade}>
                {STOCK_GRADE_LABELS[grade]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-location" className={styles.fieldLabel}>
            Storage Location
          </label>
          <select
            id="stock-location"
            className={styles.control}
            value={draft.locationId}
            onChange={(event) => onDraftChange('locationId', event.target.value)}
          >
            <option value="ALL">All locations</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-status" className={styles.fieldLabel}>
            Stock Status
          </label>
          <select
            id="stock-status"
            className={styles.control}
            value={draft.status}
            onChange={(event) => onDraftChange('status', event.target.value as StockStatus | 'ALL')}
          >
            <option value="ALL">All statuses</option>
            {STOCK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STOCK_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterActions}>
          <Button type="submit">Apply Filters</Button>
          <Button variant="secondary" onClick={onReset}>
            Reset
          </Button>
        </div>
      </div>
    </form>
  );
}
