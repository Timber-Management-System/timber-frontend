'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/Button';

import { useStockOverview } from '../hooks/useStockOverview';

import { InventoryActions } from './InventoryActions';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { StockCategoryTabs, STOCK_PANEL_ID } from './StockCategoryTabs';
import { StockDetailsDrawer } from './StockDetailsDrawer';
import { StockFilters } from './StockFilters';
import { StockIcon } from './StockIcons';
import { StockMovementModal } from './StockMovementModal';
import { StockPagination } from './StockPagination';
import { StockSummaryStats } from './StockSummaryStats';
import { StockTable } from './StockTable';
import { StockToast } from './StockToast';
import styles from '../styles/stock-overview.module.css';

/** FR-29 Stock Overview. Frontend demo: all data is mock data held in client state. */
export function StockOverviewDashboard() {
  const s = useStockOverview();

  return (
    <section className={styles.page} aria-labelledby="stock-overview-title">
      {/* <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link href="/dashboard">Home</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">Inventory</span>
      </nav> */}

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li>
            <Link href="/dashboard">Home</Link>
          </li>
          <li>Inventory</li>
          <li aria-current="page">Stock overview</li>
        </ol>
      </nav>

      <header className={styles.head}>
        <div>
          <h1 id="stock-overview-title" className={styles.title}>
            Inventory Management
          </h1>
          <p className={styles.subtitle}>
            Monitor timber stock, availability and inventory movements.{' '}
          </p>
        </div>
        <Button variant="secondary" leftIcon={<StockIcon name="download" />} onClick={s.exportCsv}>
          Export
        </Button>
      </header>

      <StockSummaryStats stats={s.stats} />

      <StockFilters
        filters={s.filters}
        draft={s.draft}
        species={s.speciesOptions}
        locations={s.locations}
        onSearch={s.setSearch}
        onDraftChange={s.updateDraft}
        onApply={s.applyDraft}
        onReset={s.resetFilters}
      />

      <section className={styles.panel} aria-labelledby="current-stock-title">
        <div className={styles.panelHead}>
          <div>
            <h2 id="current-stock-title" className={styles.panelTitle}>
              Current Stock
            </h2>
            <p className={styles.panelHint}>Real-time overview across all inventory stages</p>
          </div>
          <p className={styles.countPill} aria-live="polite">
            {s.pageRecords.length} record{s.pageRecords.length === 1 ? '' : 's'} shown
          </p>
        </div>

        <StockCategoryTabs active={s.category} counts={s.categoryCounts} onChange={s.setCategory} />

        <div id={STOCK_PANEL_ID} role="tabpanel" aria-labelledby={`stock-tab-${s.category}`}>
          <StockTable
            records={s.pageRecords}
            locationName={s.locationName}
            hasActiveFilters={s.activeFilterCount > 0}
            onView={s.openDetails}
            onReset={s.resetFilters}
          />
        </div>

        <StockPagination
          page={s.page}
          totalPages={s.totalPages}
          rangeStart={s.rangeStart}
          rangeEnd={s.rangeEnd}
          total={s.visibleCount}
          onChange={s.goToPage}
        />
      </section>

      <InventoryActions onAdjustment={() => s.openAdjustment()} onMovement={() => s.openMovement()} />

      {s.selectedDetails && (
        <StockDetailsDrawer
          details={s.selectedDetails}
          onClose={s.closeDetails}
          onRecordMovement={(itemId) => s.openMovement(itemId)}
        />
      )}

      {s.movementDialog.open && (
        <StockMovementModal
          records={s.records}
          locations={s.locations}
          initialItemId={s.movementDialog.itemId}
          onClose={s.closeMovement}
          onSubmit={s.submitMovement}
        />
      )}

      {s.adjustmentDialog.open && (
        <StockAdjustmentModal
          records={s.records}
          locations={s.locations}
          initialItemId={s.adjustmentDialog.itemId}
          onClose={s.closeAdjustment}
          onSubmit={s.submitAdjustment}
        />
      )}

      <StockToast toast={s.toast} onDismiss={s.dismissToast} />
    </section>
  );
}
