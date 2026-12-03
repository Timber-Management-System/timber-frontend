'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import type { InventoryFilterParams, StockItem, ViewState } from '../types';
import styles from './StockTable.module.css';

interface StockTableProps {
  items: StockItem[];
  viewState: ViewState;
  errorMessage?: string | null;
  totalItems?: number;
  totalVolumeM3?: number;
  reservedVolumeM3?: number;
  filters?: InventoryFilterParams;
  onFilterChange?: (newFilters: InventoryFilterParams) => void;
  onCategoryTabChange?: (tab: string) => void;
  onApplyFilters?: () => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onSelectItem?: (item: StockItem) => void;
  onExportPdf?: () => void;
  onExportExcel?: () => void;
}

const CATEGORY_TABS = [
  { id: 'All', label: 'All (248)' },
  { id: 'Raw logs', label: 'Raw logs (120)' },
  { id: 'In processing', label: 'In processing (14)' },
  { id: 'Finished', label: 'Finished (110)' },
  { id: 'By-products', label: 'By-products (4)' },
];

const SPECIES_OPTIONS = ['All species', 'Teak', 'Mahogany', 'Jak', 'Pine', 'Eucalyptus'];
const GRADE_OPTIONS = ['All grades', 'A', 'B', 'C'];
const SIZE_OPTIONS = ['All sizes', '2.4 m', '2.8 m', '3.0 m', '2400×150×25', '2400×100×100'];
const LOCATION_OPTIONS = [
  'All locations',
  'Yard A',
  'Yard B',
  'Sawmill A',
  'Rack 17',
  'Rack 18',
  'Rack 19',
];

export function StockTable({
  items,
  viewState,
  errorMessage,
  totalItems = 248,
  totalVolumeM3 = 1240.0,
  reservedVolumeM3 = 120.0,
  filters,
  onFilterChange,
  onCategoryTabChange,
  onApplyFilters,
  onResetFilters,
  onRetry,
  onSelectItem,
  onExportPdf,
  onExportExcel,
}: StockTableProps) {
  const isLoading = viewState === 'loading';
  const isEmpty = viewState === 'empty' || (!isLoading && items.length === 0);
  const isError = viewState === 'error';

  // Interactive pagination: 12 items per page as specified
  const PAGE_SIZE = 12;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset page to 1 when filters or item count changes
  const filterKey = `${filters?.categoryTab || ''}_${filters?.species || ''}_${filters?.grade || ''}_${filters?.size || ''}_${filters?.location || ''}_${filters?.searchQuery || ''}_${items.length}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, items.length);
  const displayedItems = items.slice(startIndex, endIndex);

  // Dynamic totals for the currently displayed / filtered page
  const pageVolume = displayedItems.reduce((acc, item) => acc + item.quantityM3, 0);
  const pageReserved = displayedItems
    .filter((i) => i.status === 'Reserved')
    .reduce((acc, item) => acc + item.quantityM3, 0);

  const getStatusClass = (status: StockItem['status']) => {
    switch (status) {
      case 'Available':
        return styles.statusAvailable;
      case 'Reserved':
        return styles.statusReserved;
      case 'In processing':
        return styles.statusProcessing;
      case 'Low stock':
        return styles.statusLowStock;
      case 'Damaged':
        return styles.statusDamaged;
      default:
        return '';
    }
  };

  const handleFilterFieldChange = (field: keyof InventoryFilterParams, val: string) => {
    if (onFilterChange && filters) {
      onFilterChange({
        ...filters,
        [field]: val,
      });
    }
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onApplyFilters) {
      onApplyFilters();
    }
  };

  // Check active filter pills
  const hasActiveFilters =
    Boolean(filters?.searchQuery) ||
    (Boolean(filters?.species) && filters?.species !== 'All species' && filters?.species !== 'All') ||
    (Boolean(filters?.grade) && filters?.grade !== 'All grades' && filters?.grade !== 'All') ||
    (Boolean(filters?.size) && filters?.size !== 'All sizes' && filters?.size !== 'All') ||
    (Boolean(filters?.location) && filters?.location !== 'All locations' && filters?.location !== 'All');

  // Fallback Excel export (CSV format)
  const defaultExportExcel = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Item Code,Type,Species,Grade,Size,Location,Reference,Volume (m3),Age (days),Status\n' +
      items
        .map(
          (i) =>
            `"${i.itemCode}","${i.type}","${i.species}","${i.grade}","${i.size}","${i.location}","${i.reference}",${i.quantityM3},${i.ageDays},"${i.status}"`
        )
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `inventory_stock_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportExcelClick = () => {
    if (onExportExcel) {
      onExportExcel();
    } else {
      defaultExportExcel();
    }
  };

  const handleExportPdfClick = () => {
    if (onExportPdf) {
      onExportPdf();
    } else {
      window.print();
    }
  };

  return (
    <div className={styles.tableCard} id="stock-details-section">
      {/* 1. Header with Title, Count badge and Export Actions */}
      <div className={styles.cardHeader}>
        <div className={styles.headerLeft}>
          <h2 className={styles.cardTitle}>Stock details</h2>
          <span className={styles.itemCountBadge}>
            {isLoading ? '...' : `${items.length} items`}
          </span>
        </div>
        <div className={styles.headerActions}>
          <Link
            href="/reports/inventory-ageing/locations"
            className={buttonClassName({ variant: 'secondary', size: 'md' })}
          >
            <Icon name="grid" size={14} />
            Storage locations
          </Link>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleExportPdfClick}
            disabled={isLoading || isError}
          >
            Export PDF
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={handleExportExcelClick}
            disabled={isLoading || isError}
          >
            Export Excel
          </Button>
        </div>
      </div>

      {/* 2. Integrated Filter Toolbar */}
      {filters && (
        <form className={styles.filterToolbar} onSubmit={handleFilterSubmit}>
          <div className={styles.filterGrid}>
            {/* Search */}
            <div className={styles.searchFieldGroup}>
              <label htmlFor="stock-table-search" className={styles.filterLabel}>
                Search
              </label>
              <div className={styles.searchWrapper}>
                <span className={styles.searchIcon}>
                  <Icon name="search" size={14} />
                </span>
                <input
                  id="stock-table-search"
                  type="text"
                  className={styles.filterInput}
                  placeholder="Log ID or species"
                  value={filters.searchQuery}
                  onChange={(e) => handleFilterFieldChange('searchQuery', e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>

            {/* Species */}
            <div className={styles.filterFieldGroup}>
              <label htmlFor="stock-table-species" className={styles.filterLabel}>
                Species
              </label>
              <select
                id="stock-table-species"
                className={styles.filterSelect}
                value={filters.species}
                onChange={(e) => handleFilterFieldChange('species', e.target.value)}
                disabled={isLoading}
              >
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Grade */}
            <div className={styles.filterFieldGroup}>
              <label htmlFor="stock-table-grade" className={styles.filterLabel}>
                Grade
              </label>
              <select
                id="stock-table-grade"
                className={styles.filterSelect}
                value={filters.grade}
                onChange={(e) => handleFilterFieldChange('grade', e.target.value)}
                disabled={isLoading}
              >
                {GRADE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Size */}
            <div className={styles.filterFieldGroup}>
              <label htmlFor="stock-table-size" className={styles.filterLabel}>
                Size
              </label>
              <select
                id="stock-table-size"
                className={styles.filterSelect}
                value={filters.size}
                onChange={(e) => handleFilterFieldChange('size', e.target.value)}
                disabled={isLoading}
              >
                {SIZE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Storage Location */}
            <div className={styles.filterFieldGroup}>
              <label htmlFor="stock-table-location" className={styles.filterLabel}>
                Storage location
              </label>
              <select
                id="stock-table-location"
                className={styles.filterSelect}
                value={filters.location}
                onChange={(e) => handleFilterFieldChange('location', e.target.value)}
                disabled={isLoading}
              >
                {LOCATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* Actions */}
            <div className={styles.filterActions}>
              <Button type="submit" variant="primary" size="md" loading={isLoading}>
                Apply
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={onResetFilters}
                disabled={isLoading}
              >
                Reset
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* 3. Category Tabs & Active Filter Chips */}
      {filters && (
        <div className={styles.categoryTabsBar}>
          <div className={styles.categoryPills} role="tablist" aria-label="Inventory Category Filters">
            {CATEGORY_TABS.map((tab) => {
              const isActive = (filters.categoryTab || 'All') === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`${styles.categoryPill} ${isActive ? styles.categoryPillActive : ''}`}
                  onClick={() => onCategoryTabChange?.(tab.id)}
                  disabled={isLoading}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Filter Chips */}
          {hasActiveFilters && (
            <div className={styles.activeFilterPills}>
              <span className={styles.activeFiltersLabel}>Active filters:</span>
              {filters.searchQuery && (
                <span className={styles.filterChip}>
                  Search: &ldquo;{filters.searchQuery}&rdquo;
                  <button
                    type="button"
                    onClick={() => handleFilterFieldChange('searchQuery', '')}
                    className={styles.chipRemoveBtn}
                    aria-label="Remove search filter"
                  >
                    ✕
                  </button>
                </span>
              )}
              {filters.species && filters.species !== 'All species' && (
                <span className={styles.filterChip}>
                  Species: {filters.species}
                  <button
                    type="button"
                    onClick={() => handleFilterFieldChange('species', 'All species')}
                    className={styles.chipRemoveBtn}
                    aria-label="Remove species filter"
                  >
                    ✕
                  </button>
                </span>
              )}
              {filters.grade && filters.grade !== 'All grades' && (
                <span className={styles.filterChip}>
                  Grade: {filters.grade}
                  <button
                    type="button"
                    onClick={() => handleFilterFieldChange('grade', 'All grades')}
                    className={styles.chipRemoveBtn}
                    aria-label="Remove grade filter"
                  >
                    ✕
                  </button>
                </span>
              )}
              {filters.size && filters.size !== 'All sizes' && (
                <span className={styles.filterChip}>
                  Size: {filters.size}
                  <button
                    type="button"
                    onClick={() => handleFilterFieldChange('size', 'All sizes')}
                    className={styles.chipRemoveBtn}
                    aria-label="Remove size filter"
                  >
                    ✕
                  </button>
                </span>
              )}
              {filters.location && filters.location !== 'All locations' && (
                <span className={styles.filterChip}>
                  Location: {filters.location}
                  <button
                    type="button"
                    onClick={() => handleFilterFieldChange('location', 'All locations')}
                    className={styles.chipRemoveBtn}
                    aria-label="Remove location filter"
                  >
                    ✕
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={onResetFilters}
                className={styles.clearAllLink}
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}

      {/* ERROR STATE */}
      {isError && (
        <div className={styles.errorState} role="alert">
          <div className={styles.errorIcon}>
            <Icon name="warning" />
          </div>
          <div className={styles.errorContent}>
            <h3 className={styles.errorTitle}>Unable to load stock records</h3>
            <p className={styles.errorMessage}>
              {errorMessage || 'A network error occurred while communicating with the inventory service.'}
            </p>
            <div className={styles.errorAction}>
              <Button variant="secondary" onClick={onRetry} leftIcon={<Icon name="sliders" />}>
                Try again
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* EMPTY STATE */}
      {!isError && isEmpty && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <Icon name="search" />
          </div>
          <h3 className={styles.emptyTitle}>No stock items found</h3>
          <p className={styles.emptyMessage}>
            No timber or logs match your current filter criteria. Try adjusting your filters or resetting them.
          </p>
          <Button variant="secondary" onClick={onResetFilters}>
            Clear all filters
          </Button>
        </div>
      )}

      {/* TABLE DATA & SKELETON */}
      {!isError && !isEmpty && (
        <>
          <div className={styles.tableResponsive}>
            <table className={styles.table}>
              <colgroup>
                <col style={{ width: '11%' }} />
                <col style={{ width: '10%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '6%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '9%' }} />
                <col style={{ width: '7%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Item code</th>
                  <th>Type</th>
                  <th>Species</th>
                  <th>Grade</th>
                  <th>Size</th>
                  <th>Location</th>
                  <th>Reference</th>
                  <th className={styles.alignRight}>Volume (m³)</th>
                  <th className={styles.alignRight}>Age (days)</th>
                  <th>Status</th>
                  <th className={styles.alignCenter}>Action</th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={`skeleton-row-${idx}`}>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '90px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '80px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '60px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '30px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '70px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '60px' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '95px' }} />
                        </td>
                        <td className={styles.alignRight}>
                          <div className={styles.skeletonCell} style={{ width: '45px', marginLeft: 'auto' }} />
                        </td>
                        <td className={styles.alignRight}>
                          <div className={styles.skeletonCell} style={{ width: '35px', marginLeft: 'auto' }} />
                        </td>
                        <td>
                          <div className={styles.skeletonCell} style={{ width: '65px' }} />
                        </td>
                        <td className={styles.alignCenter}>
                          <div className={styles.skeletonCell} style={{ width: '50px', margin: '0 auto' }} />
                        </td>
                      </tr>
                    ))
                  : displayedItems.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => onSelectItem?.(item)}
                        className={styles.row}
                      >
                        <td className={styles.itemCode}>{item.itemCode}</td>
                        <td>{item.type}</td>
                        <td>{item.species}</td>
                        <td>{item.grade}</td>
                        <td>{item.size}</td>
                        <td>{item.location}</td>
                        <td className={styles.refCode}>{item.reference}</td>
                        <td className={`${styles.alignRight} ${styles.tabularNum}`}>
                          {item.quantityM3.toFixed(3)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.tabularNum}`}>
                          <span
                            className={
                              item.ageDays > 90
                                ? styles.ageCritical
                                : item.ageDays > 60
                                ? styles.ageWarning
                                : styles.ageNormal
                            }
                          >
                            {item.ageDays}
                          </span>
                        </td>
                        <td>
                          <span className={`${styles.statusPill} ${getStatusClass(item.status)}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className={styles.alignCenter}>
                          <Link
                            href={`/reports/inventory-ageing/${item.id}`}
                            className={styles.viewLink}
                            onClick={(e) => e.stopPropagation()}
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {/* 4. Footer summary bar with dynamic page totals & pagination */}
          <div className={styles.footerSummaryBar}>
            <div className={styles.footerMetrics}>
              <div className={styles.metricItem}>
                <span className={styles.metricLabel}>Total items</span>
                <span className={styles.metricValue}>{totalItems || items.length}</span>
              </div>
              <div className={styles.metricItem}>
                <span className={styles.metricLabel}>Page volume</span>
                <span className={styles.metricValue}>{pageVolume.toFixed(3)} m³</span>
              </div>
              <div className={styles.metricItem}>
                <span className={styles.metricLabel}>Reserved volume</span>
                <span className={styles.metricValue}>
                  {reservedVolumeM3 ? `${reservedVolumeM3.toFixed(1)} m³` : `${pageReserved.toFixed(3)} m³`}
                </span>
              </div>
              <div className={styles.metricItem}>
                <span className={styles.metricLabel}>Total inventory</span>
                <span className={styles.metricValue}>{totalVolumeM3.toLocaleString()} m³</span>
              </div>
            </div>

            <div className={styles.paginationArea}>
              <span className={styles.paginationText}>
                Showing {items.length > 0 ? startIndex + 1 : 0}–{endIndex} of {items.length} items
              </span>
              <div className={styles.pagination} aria-label="Table pagination">
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={validCurrentPage <= 1}
                >
                  Prev
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`${styles.pageBtn} ${pageNum === validCurrentPage ? styles.pageBtnActive : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={validCurrentPage >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
