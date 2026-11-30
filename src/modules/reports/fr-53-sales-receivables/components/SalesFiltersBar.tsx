'use client';

import { Button } from '@/shared/components/ui/Button';
import type { SalesReportFilters } from '../types/salesReport.types';
import styles from './SalesFiltersBar.module.css';

interface SalesFiltersBarProps {
  filters: SalesReportFilters;
  onChange: (f: SalesReportFilters) => void;
  onApply: () => void;
  onReset: () => void;
  onExportPdf?: () => void;
  onExportExcel?: () => void;
  isLoading: boolean;
}

export function SalesFiltersBar({
  filters,
  onChange,
  onApply,
  onReset,
  onExportPdf,
  onExportExcel,
  isLoading,
}: SalesFiltersBarProps) {
  return (
    <div className={styles.card}>
      <form
        className={styles.row}
        onSubmit={(e) => {
          e.preventDefault();
          onApply();
        }}
      >
        <div className={styles.filterControls}>
          <div className={styles.group}>
            <label className={styles.label} htmlFor="sr-date-from">
              Date from
            </label>
            <input
              id="sr-date-from"
              type="date"
              className={styles.input}
              value={filters.dateFrom}
              onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
            />
          </div>

          <div className={styles.group}>
            <label className={styles.label} htmlFor="sr-date-to">
              Date to
            </label>
            <input
              id="sr-date-to"
              type="date"
              className={styles.input}
              value={filters.dateTo}
              onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
            />
          </div>

          <div className={styles.group}>
            <label className={styles.label} htmlFor="sr-species">
              Species
            </label>
            <select
              id="sr-species"
              className={styles.select}
              value={filters.species}
              onChange={(e) => onChange({ ...filters, species: e.target.value })}
            >
              <option value="ALL">All species</option>
              <option value="TEAK">Teak</option>
              <option value="MAHOGANY">Mahogany</option>
              <option value="JAK">Jak</option>
            </select>
          </div>

          <div className={styles.actions}>
            <Button type="submit" variant="primary" size="md" loading={isLoading}>
              Apply
            </Button>
            <Button type="button" variant="secondary" size="md" onClick={onReset} disabled={isLoading}>
              Reset
            </Button>
          </div>
        </div>

        {(onExportPdf || onExportExcel) && (
          <div className={styles.exportActions}>
            {onExportPdf && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={onExportPdf}
                disabled={isLoading}
              >
                Export PDF
              </Button>
            )}
            {onExportExcel && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={onExportExcel}
                disabled={isLoading}
              >
                Export Excel
              </Button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
