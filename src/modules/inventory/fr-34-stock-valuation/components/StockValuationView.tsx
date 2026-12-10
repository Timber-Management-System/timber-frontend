'use client';

import { useMemo, useState } from 'react';
import styles from './StockValuationView.module.css';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';

import {
  stockValuationData,
  formatCurrency,
  totalStockVolume,
  totalStockValue,
  weightedAverageCost,
} from '../stockValuationData';

import {
  ValuationMethodView,
  type ValuationMethod,
} from './ValuationMethodView';

import { StockValuationDetailsView } from './StockValuationDetailsView';

type Screen = 'overview' | 'method-details' | 'details';

export function StockValuationView() {
  const [activeScreen, setActiveScreen] = useState<Screen>('overview');

  const [selectedMethod, setSelectedMethod] =
    useState<ValuationMethod>('FIFO');

  const [search, setSearch] = useState('');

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
    setActiveScreen('overview');
  };

  return (
    <main className={styles.page}>
      {activeScreen === 'overview' && (
        <>
          <PageHeader
            title="Stock Valuation Overview"
            description="Monitor and manage the financial value of timber inventory."
          />

          {/* KPI Summary */}
          <section
            className={styles.summary}
            aria-label="Stock valuation summary"
          >
            <StatCard
              title="Total Stock Value"
              value={formatCurrency(totalStockValue)}
              icon={<span aria-hidden="true">¤</span>}
              subtitle="Total value of timber inventory"
              tone="neutral"
            />

            <StatCard
              title="Total Stock Volume"
              value={totalStockVolume.toFixed(1)}
              unit="m³"
              icon={<span aria-hidden="true">◫</span>}
              subtitle="Combined volume across all stock batches"
              tone="info"
            />

            <StatCard
              title="Total Batches"
              value={totalBatches}
              icon={<span aria-hidden="true">▤</span>}
              subtitle="Total timber stock batches"
              tone="success"
            />

            <StatCard
              title="Weighted Average Cost"
              value={formatCurrency(weightedAverageCost)}
              icon={<span aria-hidden="true">≈</span>}
              subtitle="Weighted average cost per cubic metre"
              tone="neutral"
            />
          </section>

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
                  aria-pressed={selectedMethod === 'FIFO'}
                  className={`${styles.methodOption} ${
                    selectedMethod === 'FIFO'
                      ? styles.methodOptionActive
                      : ''
                  }`}
                  onClick={() => setSelectedMethod('FIFO')}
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
                      selectedMethod === 'FIFO'
                        ? styles.methodOptionStatusActive
                        : ''
                    }`}
                  >
                    {selectedMethod === 'FIFO' ? (
                      <>
                        <span aria-hidden="true">✓</span>
                        <span>Selected</span>
                      </>
                    ) : (
                      'Select'
                    )}
                  </span>
                </button>

                {/* Weighted Average */}
                <button
                  type="button"
                  aria-pressed={selectedMethod === 'WEIGHTED_AVERAGE'}
                  className={`${styles.methodOption} ${
                    selectedMethod === 'WEIGHTED_AVERAGE'
                      ? styles.methodOptionActive
                      : ''
                  }`}
                  onClick={() =>
                    setSelectedMethod('WEIGHTED_AVERAGE')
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
                      selectedMethod === 'WEIGHTED_AVERAGE'
                        ? styles.methodOptionStatusActive
                        : ''
                    }`}
                  >
                    {selectedMethod === 'WEIGHTED_AVERAGE' ? (
                      <>
                        <span aria-hidden="true">✓</span>
                        <span>Selected</span>
                      </>
                    ) : (
                      'Select'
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
                      setActiveScreen('method-details')
                    }
                  >
                    View Method Details{' '}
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
                  onClick={() => setActiveScreen('details')}
                >
                  View Valuation Details{' '}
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
                  onClick={() => setSearch('')}
                >
                  Clear Search
                </button>
              )}
            </div>

            <div className={styles.resultInfo}>
              <span>
                Showing <strong>{filteredStock.length}</strong> of{' '}
                <strong>{totalBatches}</strong> batches
              </span>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Batch ID</th>
                    <th>Species</th>
                    <th>Location</th>
                    <th className={styles.alignRight}>Volume</th>
                    <th className={styles.alignRight}>
                      Unit Cost / m³
                    </th>
                    <th className={styles.alignRight}>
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
                          className={`${styles.numeric} ${styles.alignRight}`}
                        >
                          {item.volume.toFixed(1)} m³
                        </td>

                        <td
                          className={`${styles.numeric} ${styles.alignRight}`}
                        >
                          {formatCurrency(item.unitCost)}
                        </td>

                        <td
                          className={`${styles.totalValue} ${styles.alignRight}`}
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
                          onClick={() => setSearch('')}
                        >
                          Clear Search
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Valuation Method Details */}
      {activeScreen === 'method-details' && (
        <ValuationMethodView
          selectedMethod={selectedMethod}
          onBack={resetOverview}
        />
      )}

      {/* Stock Valuation Details */}
      {activeScreen === 'details' && (
        <StockValuationDetailsView
          selectedMethod={selectedMethod}
          onBack={resetOverview}
        />
      )}
    </main>
  );
}
