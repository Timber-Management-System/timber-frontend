'use client';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';

import { useStockOverview } from '../hooks/useStockOverview';

import { InventoryActions } from './InventoryActions';
import { StockAdjustmentModal } from './StockAdjustmentModal';
import { StockCategoryTabs, STOCK_PANEL_ID } from './StockCategoryTabs';
import { StockDetailsDrawer } from './StockDetailsDrawer';
import { StockFilters } from './StockFilters';
import { StockIcon } from './StockIcons';
import { StockMovementModal } from './StockMovementModal';
import { StockSummaryStats } from './StockSummaryStats';
import { StockTable } from './StockTable';
import { StockToast } from './StockToast';
import styles from '../styles/stock-overview.module.css';

/** FR-29 Stock Overview. Frontend demo: all data is mock data held in client state. */
export function StockOverviewDashboard() {
  const s = useStockOverview();

  return (
    <PageBody>
      <PageHeader
        title="Inventory Management"
        description="Monitor timber stock, availability and inventory movements."
        actions={
          <Button variant="secondary" leftIcon={<StockIcon name="download" />} onClick={s.exportCsv}>
            Export
          </Button>
        }
      />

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
            {s.visibleCount} record{s.visibleCount === 1 ? '' : 's'}
          </p>
        </div>

        <StockCategoryTabs active={s.category} counts={s.categoryCounts} onChange={s.setCategory} />

        <div id={STOCK_PANEL_ID} role="tabpanel" aria-labelledby={`stock-tab-${s.category}`}>
          <StockTable
            records={s.visibleRecords}
            locationName={s.locationName}
            hasActiveFilters={s.activeFilterCount > 0}
            onView={s.openDetails}
            onReset={s.resetFilters}
          />
        </div>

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
    </PageBody>
  );
}
