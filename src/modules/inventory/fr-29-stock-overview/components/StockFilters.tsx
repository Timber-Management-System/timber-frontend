import type { FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { StockFilters as Filters, StockGrade, StockLocation, StockStatus, StockType } from '../types';
import {
  STOCK_GRADES,
  STOCK_STATUSES,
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
  const t = useT();
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onApply();
  }

  return (
    <form className={styles.panel} onSubmit={handleSubmit} aria-labelledby="stock-filter-title">
      <div className={styles.panelHead}>
        <h2 id="stock-filter-title" className={styles.panelTitle}>
          <StockIcon name="funnel" size={16} /> 
          {t('stockOverview.filters.title')}
        </h2>
        <p className={styles.panelHint}>{t('stockOverview.filters.hint')}</p>
      </div>

      <div className={styles.filterGrid}>
        <div className={`${styles.field} ${styles.filterSearch}`}>
          <label htmlFor="stock-search" className={styles.fieldLabel}>
            {t('stockOverview.filters.itemOrBatch')}
          </label>
          <div className={styles.searchBox}>
            <Icon name="search" size={16} />
            <input
              id="stock-search"
              type="search"
              className={styles.searchInput}
              value={filters.search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={t('stockOverview.filters.searchPlaceholder')}
              autoComplete="off"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-type" className={styles.fieldLabel}>
            {t('stockOverview.filters.stockType')}
          </label>
          <select
            id="stock-type"
            className={styles.control}
            value={draft.type}
            onChange={(event) => onDraftChange('type', event.target.value as StockType | 'ALL')}
          >
            <option value="ALL">{t('stockOverview.filters.allStockTypes')}</option>
            {STOCK_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`stockOverview.type.${type}`)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-species" className={styles.fieldLabel}>
            {t('stockOverview.filters.species')}
          </label>
          <select
            id="stock-species"
            className={styles.control}
            value={draft.species}
            onChange={(event) => onDraftChange('species', event.target.value)}
          >
            <option value="ALL">{t('stockOverview.filters.allSpecies')}</option>
            {species.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-grade" className={styles.fieldLabel}>
            {t('stockOverview.filters.grade')}
          </label>
          <select
            id="stock-grade"
            className={styles.control}
            value={draft.grade}
            onChange={(event) => onDraftChange('grade', event.target.value as StockGrade | 'ALL')}
          >
            <option value="ALL">{t('stockOverview.filters.allGrades')}</option>
            {STOCK_GRADES.map((grade) => (
              <option key={grade} value={grade}>
                {t(`stockOverview.grade.${grade}`)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-location" className={styles.fieldLabel}>
            {t('stockOverview.filters.storageLocation')}
          </label>
          <select
            id="stock-location"
            className={styles.control}
            value={draft.locationId}
            onChange={(event) => onDraftChange('locationId', event.target.value)}
          >
            <option value="ALL">{t('stockOverview.filters.allLocations')}</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-status" className={styles.fieldLabel}>
            {t('stockOverview.filters.stockStatus')}
          </label>
          <select
            id="stock-status"
            className={styles.control}
            value={draft.status}
            onChange={(event) => onDraftChange('status', event.target.value as StockStatus | 'ALL')}
          >
            <option value="ALL">{t('stockOverview.filters.allStatuses')}</option>
            {STOCK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`stockOverview.status.${status}`)}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.filterActions}>
          <Button type="submit">{t('stockOverview.filters.apply')}</Button>
          <Button variant="secondary" onClick={onReset}>
            {t('stockOverview.filters.reset')}
          </Button>
        </div>
      </div>
    </form>
  );
}
