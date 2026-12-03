'use client';

import { Button } from '@/shared/components/ui/Button';
import type { SalesOverviewKpis, ViewState } from '../types/salesReport.types';
import styles from './SalesOverviewCards.module.css';

interface SalesOverviewCardsProps {
  kpis: SalesOverviewKpis | null;
  viewState: ViewState;
  onExportPdf: () => void;
  onExportExcel: () => void;
}

export function SalesOverviewCards({
  kpis,
  viewState,
  onExportPdf,
  onExportExcel,
}: SalesOverviewCardsProps) {
  const isLoading = viewState === 'loading';
  const isError = viewState === 'error';

  return (
    <section className={styles.section}>
      <div className={styles.headerRow}>
        <h2 className={styles.sectionTitle}>Sales overview</h2>
        <div className={styles.actions}>
          <Button
            variant="secondary"
            size="md"
            onClick={onExportPdf}
            disabled={isLoading || isError}
          >
            Export PDF
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={onExportExcel}
            disabled={isLoading || isError}
          >
            Export Excel
          </Button>
        </div>
      </div>

      <div className={styles.grid}>
        {/* Total Sales */}
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total sales</div>
          <div className={styles.cardValue}>
            {isLoading ? (
              <div className={styles.skeletonLine} />
            ) : isError ? (
              '—'
            ) : (
              kpis?.totalSalesFormatted ?? 'Rs. 4.2M'
            )}
          </div>
        </div>

        {/* Quantity Sold */}
        <div className={styles.card}>
          <div className={styles.cardLabel}>Quantity sold</div>
          <div className={styles.cardValue}>
            {isLoading ? (
              <div className={styles.skeletonLine} />
            ) : isError ? (
              '—'
            ) : (
              `${kpis?.quantitySoldM3 ?? 310} m³`
            )}
          </div>
        </div>

        {/* Outstanding */}
        <div className={styles.card}>
          <div className={styles.cardLabel}>Outstanding</div>
          <div className={styles.cardValue}>
            {isLoading ? (
              <div className={styles.skeletonLine} />
            ) : isError ? (
              '—'
            ) : (
              kpis?.outstandingFormatted ?? 'Rs. 1.8M'
            )}
          </div>
        </div>

        {/* Overdue */}
        <div className={styles.card}>
          <div className={styles.cardLabel}>Overdue</div>
          <div className={styles.cardValue}>
            {isLoading ? (
              <div className={styles.skeletonLine} />
            ) : isError ? (
              '—'
            ) : (
              kpis?.overdueFormatted ?? 'Rs. 0.6M'
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
