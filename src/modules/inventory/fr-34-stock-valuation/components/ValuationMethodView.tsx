"use client";

import { PageHeader } from "@/shared/components/layout/PageHeader";
import { Card } from "@/shared/components/ui/Card";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { Button } from "@/shared/components/ui/Button";

import { Callout } from "@/shared/components/ui/Callout";
import { useValuation } from "../hooks/useValuation";
import { formatCurrency } from "../stockValuationData";

import styles from "./ValuationMethodView.module.css";

export type ValuationMethod = "FIFO" | "WEIGHTED_AVERAGE";

type ValuationMethodViewProps = {
  selectedMethod: ValuationMethod;
  onBack: () => void;
};

export function ValuationMethodView({
  selectedMethod,
  onBack,
}: ValuationMethodViewProps) {
  const {
    batches: stockValuationData,
    totalStockVolume,
    totalStockValue,
    weightedAverageCost,
    error,
    unpriced,
  } = useValuation();
  const isFIFO = selectedMethod === "FIFO";

  // Prepare batch valuation values
  const batches = stockValuationData.map((batch) => ({
    ...batch,
    totalValue: batch.volume * batch.unitCost,
  }));

  // FIFO: Display batches from oldest to newest
  const fifoBatches = [...batches].sort(
    (a, b) =>
      new Date(a.sortDate).getTime() -
      new Date(b.sortDate).getTime()
  );

  // Weighted Average: Apply common average cost to each batch
  const weightedAverageBatches = batches.map((batch) => ({
    ...batch,
    weightedAverageValue:
      batch.volume * weightedAverageCost,
  }));

  const totalWeightedAverageValue =
    weightedAverageBatches.reduce(
      (total, batch) => total + batch.weightedAverageValue,
      0
    );

  return (
    <main className={styles.page}>
      {/* HEADER */}
      <PageHeader
        title={
          isFIFO
            ? "FIFO Valuation Details"
            : "Weighted Average Details"
        }
        description={
          isFIFO
            ? "Stock valuation using the First In, First Out method."
            : "Stock valuation using the Weighted Average Cost method."
        }
        actions={
  <div className={styles.backAction}>
    <Button variant="primary" onClick={onBack}>
      <span className={styles.backArrow}>←</span>
      Back to Overview
    </Button>
  </div>
}
      />

      {error && <Callout tone="crit">{error}</Callout>}
      {!error && unpriced > 0 && (
        <Callout tone="warn">
          {unpriced} stock lines have no unit cost yet and count as Rs. 0.00. A cost is set when goods are received against
          a purchase order.
        </Callout>
      )}

      {/* WEIGHTED AVERAGE VIEW */}
      {!isFIFO && (
        <>
          <Card
            title="Summary & Formula"
            subtitle="Selected valuation method and calculated average unit cost."
          >
            <div className={styles.previewGrid}>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>
                  SELECTED VALUATION METHOD
                </span>

                <h3>Weighted Average Cost</h3>

                <p>
                  A common average unit cost is calculated by
                  dividing total stock value by total stock volume.
                </p>
              </div>

              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>
                  AVERAGE UNIT COST
                </span>

                <h3>
                  {formatCurrency(weightedAverageCost)} / m³
                </h3>

                <p>
                  Calculated using the current total inventory value
                  and volume.
                </p>
              </div>
            </div>

            <div className={styles.formulaBar}>
              <span>Weighted Average Cost Formula</span>

              <strong>
                {formatCurrency(totalStockValue)} ÷{" "}
                {totalStockVolume.toFixed(2)} m³ ={" "}
                {formatCurrency(weightedAverageCost)} / m³
              </strong>
            </div>
          </Card>

          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <h2>Weighted Average Batch Records</h2>

              <p>
                Batch valuation records calculated using the
                weighted average unit cost.
              </p>
            </div>

            <Card
              title="Stock Valuation Records"
              subtitle="Individual batch volumes and their calculated values."
            >
              <DataTable caption="Stock Valuation Records" minWidth={720} pageSize={false}>
                  <thead>
                    <tr>
                      <th scope="col">Batch ID</th>
                      <th scope="col">Received Date</th>
                      <th scope="col" className={tableStyles.num}>Volume</th>
                      <th scope="col" className={tableStyles.num}>
                        Original Unit Cost / m³
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        Weighted Average Cost / m³
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        Valued Amount
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {weightedAverageBatches.map((batch) => (
                      <tr key={batch.id}>
                        <td>
                          <strong>{batch.id}</strong>
                        </td>

                        <td>{batch.receivedDate}</td>

                        <td className={tableStyles.num}>
                          {batch.volume.toFixed(2)} m³
                        </td>

                        <td className={tableStyles.num}>
                          {formatCurrency(batch.unitCost)}
                        </td>

                        <td className={tableStyles.num}>
                          {formatCurrency(weightedAverageCost)}
                        </td>

                        <td className={tableStyles.num}>
                          <strong>
                            {formatCurrency(
                              batch.weightedAverageValue
                            )}
                          </strong>
                        </td>
                      </tr>
                    ))}

                    <tr className={styles.totalRow}>
                      <td colSpan={2}>
                        <strong>Total Stock</strong>
                      </td>

                      <td className={tableStyles.num}>
                        <strong>
                          {totalStockVolume.toFixed(2)} m³
                        </strong>
                      </td>

                      <td className={tableStyles.num}>-</td>

                      <td className={tableStyles.num}>
                        <strong>
                          {formatCurrency(weightedAverageCost)}
                        </strong>
                      </td>

                      <td className={tableStyles.num}>
                        <strong>
                          {formatCurrency(totalWeightedAverageValue)}
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </DataTable>
            </Card>
          </section>
        </>
      )}

      {/* FIFO VIEW */}
      {isFIFO && (
        <>
          {/* FIFO SUMMARY */}
          <Card
            title="FIFO Valuation Summary"
            subtitle="Overview of the current FIFO inventory valuation."
          >
            <div
              className={`${styles.previewGrid} ${styles.fifoSummaryGrid}`}
            >
              {/* CARD 1 */}
              <div
                className={`${styles.previewItem} ${styles.fifoSummaryItem}`}
              >
                <span className={styles.previewLabel}>
                  VALUATION METHOD
                </span>

                <h3>First In, First Out (FIFO)</h3>

                <p>
                  The oldest received stock batches are considered
                  first when stock is issued.
                </p>
              </div>

              {/* CARD 2 */}
              <div
                className={`${styles.previewItem} ${styles.fifoSummaryItem}`}
              >
                <span className={styles.previewLabel}>
                  BATCH ORDER
                </span>

                <h3>Oldest to Newest</h3>

                <p>
                  Batches are arranged according to their received
                  dates.
                </p>
              </div>

              {/* CARD 3 */}
              <div
                className={`${styles.previewItem} ${styles.fifoSummaryItem}`}
              >
                <span className={styles.previewLabel}>
                  TOTAL STOCK BATCHES
                </span>

                <h3>{batches.length}</h3>

                <p>
                  Number of batches currently included in stock
                  valuation.
                </p>
              </div>

              {/* CARD 4 */}
              <div
                className={`${styles.previewItem} ${styles.fifoSummaryItem}`}
              >
                <span className={styles.previewLabel}>
                  TOTAL STOCK VOLUME
                </span>

                <h3>{totalStockVolume.toFixed(2)} m³</h3>

                <p>
                  Combined volume across all available stock batches.
                </p>
              </div>
            </div>

            <div
              className={`${styles.formulaBar} ${styles.fifoSummaryFormula}`}
            >
              <span>Total Stock Value</span>

              <strong>{formatCurrency(totalStockValue)}</strong>
            </div>
          </Card>

          {/* FIFO BATCH RECORDS */}
          <section className={styles.section}>
            <div className={styles.sectionHeading}>
              <h2>FIFO Batch Valuation Records</h2>

              <p>
                Stock batches arranged from the earliest received
                date to the latest received date.
              </p>
            </div>

            <Card
              title="Stock Valuation Records"
              subtitle="Each batch retains its original unit cost and stock value."
            >
              <DataTable caption="FIFO stock valuation records" minWidth={720} pageSize={false}>
                  <colgroup>
                    <col style={{ width: "17%" }} />
                    <col style={{ width: "20%" }} />
                    <col style={{ width: "15%" }} />
                    <col style={{ width: "21%" }} />
                    <col style={{ width: "27%" }} />
                  </colgroup>

                  <thead>
                    <tr>
                      <th scope="col">Batch ID</th>
                      <th scope="col">Received Date</th>
                      <th scope="col" className={tableStyles.num}>Volume</th>
                      <th scope="col" className={tableStyles.num}>
                        Unit Cost / m³
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        Total Stock Value
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {fifoBatches.map((batch) => (
                      <tr key={batch.id}>
                        <td>
                          <strong>{batch.id}</strong>
                        </td>

                        <td>{batch.receivedDate}</td>

                        <td className={tableStyles.num}>
                          {batch.volume.toFixed(2)} m³
                        </td>

                        <td className={tableStyles.num}>
                          {formatCurrency(batch.unitCost)}
                        </td>

                        <td className={tableStyles.num}>
                          <strong>
                            {formatCurrency(batch.totalValue)}
                          </strong>
                        </td>
                      </tr>
                    ))}

                    <tr className={styles.totalRow}>
                      <td colSpan={2}>
                        <strong>Total Stock</strong>
                      </td>

                      <td className={tableStyles.num}>
                        <strong>
                          {totalStockVolume.toFixed(2)} m³
                        </strong>
                      </td>

                      <td className={tableStyles.num}>-</td>

                      <td className={tableStyles.num}>
                        <strong>
                          {formatCurrency(totalStockValue)}
                        </strong>
                      </td>
                    </tr>
                  </tbody>
                </DataTable>
            </Card>
          </section>
        </>
      )}

      {/* DISCLAIMER NOTE */}
      <p className={styles.note}>
        Note: These calculations use sample inventory data for
        demonstration. Actual valuation will use recorded stock
        quantities, received dates and costs. FIFO issue valuation
        requires stock issue transaction records.
      </p>
    </main>
  );
}