
"use client";

import { useMemo, useState } from "react";
import styles from "./StockValuationView.module.css";

import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StatTiles } from "@/shared/components/ui/StatTiles";
import { Card } from "@/shared/components/ui/Card";
import { DataTable, tableStyles } from "@/shared/components/ui/DataTable";
import { Button } from "@/shared/components/ui/Button";
import { Icon } from "@/shared/components/ui/Icon";

import {
  stockValuationData,
  formatCurrency,
  totalStockVolume,
  totalStockValue,
  weightedAverageCost,
} from "../stockValuationData";

import {
  ValuationMethodView,
  type ValuationMethod,
} from "./ValuationMethodView";

import { StockValuationDetailsView } from "./StockValuationDetailsView";

type Screen = "overview" | "method-details" | "details";

export function StockValuationView() {
  const [activeScreen, setActiveScreen] =
    useState<Screen>("overview");

  const [selectedMethod, setSelectedMethod] =
    useState<ValuationMethod>("FIFO");

  const [search, setSearch] = useState("");

  const totalBatches = stockValuationData.length;

  const filteredStock = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return stockValuationData.filter((item) => {
      const recordText =
        `${item.id} ${item.species} ${item.location}`.toLowerCase();

      return recordText.includes(searchText);
    });
  }, [search]);

  const resetOverview = () => {
    setActiveScreen("overview");
  };

  return (
    <main className={styles.page}>
      {activeScreen === "overview" && (
        <>
          <PageHeader
            title="Stock Valuation Overview"
            description="Monitor and manage the financial value of timber inventory."
          />

          {/* KPI Summary */}
          <StatTiles
            label="Stock valuation summary"
            tiles={[
              {
                id: 'value',
                label: 'Total Stock Value',
                value: formatCurrency(totalStockValue),
                hint: 'Total value of timber inventory',
                icon: 'wallet',
              },
              {
                id: 'volume',
                label: 'Total Stock Volume',
                value: totalStockVolume.toFixed(1),
                unit: 'm³',
                hint: 'Combined volume across all stock batches',
                icon: 'box',
              },
              {
                id: 'batches',
                label: 'Total Batches',
                value: totalBatches,
                hint: 'Total timber stock batches',
                icon: 'tree',
              },
              {
                id: 'average',
                label: 'Weighted Average Cost',
                value: formatCurrency(weightedAverageCost),
                hint: 'Weighted average cost per cubic metre',
                icon: 'chart',
              },
            ]}
          />

          {/* Valuation Method Selection */}
          <Card
            title="Valuation Method"
            subtitle="Select the method used to calculate timber stock value."
          >
            <div className={styles.methodSelection}>
              <div
                className={styles.methodOptions}
                role="group"
                aria-label="Select valuation method"
              >
                {/* FIFO */}
                <button
                  type="button"
                  aria-pressed={selectedMethod === "FIFO"}
                  className={`${styles.methodOption} ${
                    selectedMethod === "FIFO"
                      ? styles.methodOptionActive
                      : ""
                  }`}
                  onClick={() => setSelectedMethod("FIFO")}
                >
                  <span className={styles.methodOptionIcon}>
                    1st
                  </span>

                  <span className={styles.methodOptionText}>
                    <strong>FIFO</strong>
                    <small>First In, First Out</small>
                  </span>

                  <span
                    className={`${styles.methodOptionStatus} ${
                      selectedMethod === "FIFO"
                        ? styles.methodOptionStatusActive
                        : ""
                    }`}
                  >
                    {selectedMethod === "FIFO" ? (
                      <>
                        <span aria-hidden="true">✓</span>
                        <span>Selected</span>
                      </>
                    ) : (
                      "Select"
                    )}
                  </span>
                </button>

                {/* Weighted Average */}
                <button
                  type="button"
                  aria-pressed={
                    selectedMethod === "WEIGHTED_AVERAGE"
                  }
                  className={`${styles.methodOption} ${
                    selectedMethod === "WEIGHTED_AVERAGE"
                      ? styles.methodOptionActive
                      : ""
                  }`}
                  onClick={() =>
                    setSelectedMethod("WEIGHTED_AVERAGE")
                  }
                >
                  <span className={styles.methodOptionIcon}>
                    AVG
                  </span>

                  <span className={styles.methodOptionText}>
                    <strong>Weighted Average</strong>
                    <small>Average Cost Method</small>
                  </span>

                  <span
                    className={`${styles.methodOptionStatus} ${
                      selectedMethod === "WEIGHTED_AVERAGE"
                        ? styles.methodOptionStatusActive
                        : ""
                    }`}
                  >
                    {selectedMethod === "WEIGHTED_AVERAGE" ? (
                      <>
                        <span aria-hidden="true">✓</span>
                        <span>Selected</span>
                      </>
                    ) : (
                      "Select"
                    )}
                  </span>
                </button>
              </div>

              {/* Method Details Action */}
              <div className={styles.methodAction}>
                <div className={styles.methodDetailsButton}>
                  <Button
                    variant="primary"
                    onClick={() =>
                      setActiveScreen("method-details")
                    }
                  >
                    View Method Details{" "}
                    <span className={styles.buttonArrow}>
                      →
                    </span>
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Stock Valuation Records */}
          <Card
            title="Stock Valuation Records"
            subtitle="View timber stock valuation by batch."
            actions={
              <div className={styles.recordsAction}>
                <Button
                  variant="primary"
                  onClick={() => setActiveScreen("details")}
                >
                  View Valuation Details{" "}
                  <span className={styles.buttonArrow}>
                    →
                  </span>
                </Button>
              </div>
            }
          >
            <div className={styles.toolbar}>
              <div className={styles.search}>
                <Icon name="search" />

                <input
                  type="search"
                  aria-label="Search stock batches"
                  placeholder="Search batch, species or location..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />
              </div>

              {search && (
                <button
                  type="button"
                  className={styles.clearSearch}
                  onClick={() => setSearch("")}
                >
                  Clear Search
                </button>
              )}
            </div>

            <div className={styles.resultInfo}>
              <span>
                Showing <strong>{filteredStock.length}</strong> of{" "}
                <strong>{totalBatches}</strong> batches
              </span>
            </div>

            <DataTable caption="Stock Valuation Records" minWidth={860}>
                <thead>
                  <tr>
                    <th scope="col">Batch ID</th>
                    <th scope="col">Species</th>
                    <th scope="col">Location</th>
                    <th scope="col" className={tableStyles.num}>Volume</th>
                    <th scope="col" className={tableStyles.num}>
                      Unit Cost / m³
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      Total Value
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStock.map((item) => {
                    const totalValue =
                      item.volume * item.unitCost;

                    return (
                      <tr key={item.id}>
                        <td className={styles.batchId}>
                          {item.id}
                        </td>

                        <td className={styles.species}>
                          {item.species}
                        </td>

                        <td>{item.location}</td>

                        <td
                          className={tableStyles.num}
                        >
                          {item.volume.toFixed(1)} m³
                        </td>

                        <td
                          className={tableStyles.num}
                        >
                          {formatCurrency(item.unitCost)}
                        </td>

                        <td
                          className={`${styles.totalValue} ${tableStyles.num}`}
                        >
                          {formatCurrency(totalValue)}
                        </td>
                      </tr>
                    );
                  })}

                  {filteredStock.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className={styles.emptyState}
                      >
                        <div>No matching stock records found.</div>

                        <span>
                          Try another batch, species or location.
                        </span>

                        <button
                          type="button"
                          className={styles.clearSearch}
                          onClick={() => setSearch("")}
                        >
                          Clear Search
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </DataTable>
          </Card>
        </>
      )}

      {/* Valuation Method Details */}
      {activeScreen === "method-details" && (
        <ValuationMethodView
          selectedMethod={selectedMethod}
          onBack={resetOverview}
        />
      )}

      {/* Stock Valuation Details */}
      {activeScreen === "details" && (
        <StockValuationDetailsView
          selectedMethod={selectedMethod}
          onBack={resetOverview}
        />
      )}
    </main>
  );
}
