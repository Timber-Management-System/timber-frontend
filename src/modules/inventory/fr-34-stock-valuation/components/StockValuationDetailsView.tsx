
"use client";

import { useMemo, useState } from "react";

import { PageHeader } from "@/shared/components/layout/PageHeader";
import { Card } from "@/shared/components/ui/Card";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { Button } from "@/shared/components/ui/Button";

import type { ValuationMethod } from "./ValuationMethodView";

import { Callout } from "@/shared/components/ui/Callout";
import { useValuation } from "../hooks/useValuation";
import { formatCurrency } from "../stockValuationData";

import styles from "./StockValuationDetailsView.module.css";

type StockValuationDetailsViewProps = {
  onBack: () => void;
  selectedMethod: ValuationMethod;
};

export function StockValuationDetailsView({
  onBack,
  selectedMethod,
}: StockValuationDetailsViewProps) {
  const {
    batches: stockValuationData,
    totalStockVolume,
    totalStockValue,
    weightedAverageCost,
    error,
    unpriced,
  } = useValuation();
  const [search, setSearch] = useState("");

  const [selectedBatchId, setSelectedBatchId] = useState(
    stockValuationData[0]?.id ?? ""
  );

  const methodLabel =
    selectedMethod === "FIFO" ? "FIFO" : "Weighted Average";

  const filteredDetails = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return stockValuationData.filter((item) =>
      `${item.id} ${item.species} ${item.location}`
        .toLowerCase()
        .includes(searchValue)
    );
  }, [search, stockValuationData]);

  const selectedBatch =
    filteredDetails.find((item) => item.id === selectedBatchId) ??
    filteredDetails[0] ??
    null;

  const totalBatches = stockValuationData.length;

  const selectedBatchValue = selectedBatch
    ? selectedBatch.volume * selectedBatch.unitCost
    : 0;

  return (
    <main className={styles.page}>
      <PageHeader
        title="Stock Valuation Details"
        description="Review timber stock batches and their current inventory values."
      />

      {error && <Callout tone="crit">{error}</Callout>}
      {!error && unpriced > 0 && (
        <Callout tone="warn">
          {unpriced} stock lines have no unit cost yet and count as Rs. 0.00. A cost is set when goods are received against
          a purchase order.
        </Callout>
      )}

      {/* Back to Overview */}
      <div className={styles.backButton}>
        <Button variant="primary" onClick={onBack}>
          <span className={styles.backArrow}>←</span>
          Back to Overview
        </Button>
      </div>

      {/* Valuation Summary */}
      <Card>
        <div className={styles.section}>
          <div className={styles.reportHeader}>
            <div>
              <h2>Valuation Summary</h2>
              <p>
                Overall stock valuation based on recorded batch
                volumes and unit costs.
              </p>
            </div>
          </div>

          <div className={styles.summaryGrid}>
            <div className={styles.reportItem}>
              <span>Valuation Method</span>
              <strong>{methodLabel}</strong>
            </div>

            <div className={styles.reportItem}>
              <span>Total Batches</span>
              <strong>{totalBatches}</strong>
            </div>

            <div className={styles.reportItem}>
              <span>Total Stock Volume</span>
              <strong>{totalStockVolume.toFixed(2)} m³</strong>
            </div>

            <div className={styles.reportItem}>
              <span>Total Stock Value</span>
              <strong>{formatCurrency(totalStockValue)}</strong>
            </div>

            <div className={styles.reportItem}>
              <span>Weighted Average Cost per m³</span>
              <strong>
                {formatCurrency(weightedAverageCost)}
              </strong>
            </div>
          </div>
        </div>
      </Card>

      {/* Batch Valuation Records */}
      <Card>
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div>
              <h2>Batch Valuation Records</h2>
              <p>
                Search and select a stock batch to view its
                valuation details.
              </p>
            </div>

            <input
              className={styles.search}
              type="search"
              placeholder="Search batch, species or location..."
              aria-label="Search stock batches"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <DataTable caption="Stock Valuation Details" minWidth={900}>
              <thead>
                <tr>
                  <th scope="col">Batch ID</th>
                  <th scope="col">Species</th>
                  <th scope="col">Location</th>
                  <th scope="col">Received Date</th>
                  <th scope="col" className={tableStyles.num}>Volume</th>
                  <th scope="col" className={tableStyles.num}>Unit Cost / m³</th>
                  <th scope="col" className={tableStyles.num}>Total Value</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>

              <tbody>
                {filteredDetails.map((item) => {
                  const batchValue =
                    item.volume * item.unitCost;

                  const isSelected =
                    selectedBatch?.id === item.id;

                  return (
                    <tr
                      key={item.id}
                      className={
                        isSelected ? styles.selectedRow : ""
                      }
                    >
                      <td className={styles.batchId}>
                        {item.id}
                      </td>

                      <td>{item.species}</td>

                      <td>{item.location}</td>

                      <td>{item.receivedDate}</td>

                      <td className={tableStyles.num}>
                        {item.volume.toFixed(2)} m³
                      </td>

                      <td className={tableStyles.num}>
                        {formatCurrency(item.unitCost)}
                      </td>

                      <td className={`${styles.value} ${tableStyles.num}`}>
                        {formatCurrency(batchValue)}
                      </td>

                      <td className={tableStyles.actions}>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setSelectedBatchId(item.id)
                          }
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })}

                {filteredDetails.length === 0 && (
                  <tr>
                    <td colSpan={8} className={styles.empty}>
                      No matching stock batches found.
                    </td>
                  </tr>
                )}
              </tbody>
            </DataTable>
        </div>
      </Card>

      {/* Selected Batch Valuation Report */}
      <Card>
        <div className={styles.section}>
          <div className={styles.reportHeader}>
            <div>
              <h2>Batch Valuation Report</h2>
              <p>
                Valuation details for the selected stock batch.
              </p>
            </div>
          </div>

          {selectedBatch ? (
            <div className={styles.reportGrid}>
              <div className={styles.reportItem}>
                <span>Batch Reference</span>
                <strong>{selectedBatch.id}</strong>
              </div>

              <div className={styles.reportItem}>
                <span>Timber Species</span>
                <strong>{selectedBatch.species}</strong>
              </div>

              <div className={styles.reportItem}>
                <span>Storage Location</span>
                <strong>{selectedBatch.location}</strong>
              </div>

              <div className={styles.reportItem}>
                <span>Received Date</span>
                <strong>{selectedBatch.receivedDate}</strong>
              </div>

              <div className={styles.reportItem}>
                <span>Valuation Method</span>
                <strong>{methodLabel}</strong>
              </div>

              <div className={styles.reportItem}>
                <span>Stock Volume</span>
                <strong>
                  {selectedBatch.volume.toFixed(2)} m³
                </strong>
              </div>

              <div className={styles.reportItem}>
                <span>Unit Cost per m³</span>
                <strong>
                  {formatCurrency(selectedBatch.unitCost)}
                </strong>
              </div>

              <div
                className={`${styles.reportItem} ${styles.reportTotal}`}
              >
                <span>Total Stock Valuation</span>
                <strong>
                  {formatCurrency(selectedBatchValue)}
                </strong>
              </div>
            </div>
          ) : (
            <p className={styles.empty}>
              No stock batch selected.
            </p>
          )}
        </div>
      </Card>

      <p className={styles.sampleNote}>
        Note: These are sample valuation records for demonstration.
        The selected method is displayed for reporting purposes.
        Actual FIFO or Weighted Average inventory calculations will
        require stock transaction data and backend integration.
      </p>
    </main>
  );
}
