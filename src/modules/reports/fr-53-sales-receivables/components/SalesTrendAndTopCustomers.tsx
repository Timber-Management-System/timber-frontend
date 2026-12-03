'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  MOCK_TREND_DAILY,
  MOCK_TREND_MONTHLY,
  MOCK_TREND_YEARLY,
} from '../api/salesReportApi';
import type { SalesTrendPoint, TopCustomer, TrendGroupBy } from '../types/salesReport.types';
import styles from './SalesTrendAndTopCustomers.module.css';

interface SalesTrendAndTopCustomersProps {
  trend: SalesTrendPoint[];
  topCustomers: TopCustomer[];
  isLoading: boolean;
  onSelectCustomer?: (customerCode: string) => void;
}

export function SalesTrendAndTopCustomers({
  trend,
  topCustomers,
  isLoading,
  onSelectCustomer,
}: SalesTrendAndTopCustomersProps) {
  const [groupBy, setGroupBy] = useState<TrendGroupBy>('MONTH');

  if (isLoading) {
    return (
      <div className={styles.card}>
        <div style={{ height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tt-text-muted)' }}>
          Loading sales trend and top customers leaderboard...
        </div>
      </div>
    );
  }

  const currentTrend =
    groupBy === 'DAY'
      ? MOCK_TREND_DAILY
      : groupBy === 'YEAR'
        ? MOCK_TREND_YEARLY
        : trend.length > 0
          ? trend
          : MOCK_TREND_MONTHLY;

  const chartTitle =
    groupBy === 'DAY'
      ? 'Sales trend (value by day)'
      : groupBy === 'YEAR'
        ? 'Sales trend (value by year)'
        : 'Sales trend (value by month)';

  // Calculate maximum value for bar scale
  const maxVal = Math.max(...currentTrend.map((t) => t.salesValue), 1000);

  return (
    <div className={styles.card}>
      <div className={styles.headerRow}>
        <h3 className={styles.title}>Sales trend and top customers</h3>
        <div className={styles.groupRow}>
          <span>Group by</span>
          <button
            type="button"
            className={`${styles.groupBtn} ${groupBy === 'DAY' ? styles.groupBtnActive : ''}`}
            onClick={() => setGroupBy('DAY')}
          >
            Day
          </button>
          <button
            type="button"
            className={`${styles.groupBtn} ${groupBy === 'MONTH' ? styles.groupBtnActive : ''}`}
            onClick={() => setGroupBy('MONTH')}
          >
            Month
          </button>
          <button
            type="button"
            className={`${styles.groupBtn} ${groupBy === 'YEAR' ? styles.groupBtnActive : ''}`}
            onClick={() => setGroupBy('YEAR')}
          >
            Year
          </button>
        </div>
      </div>

      <div className={styles.contentGrid}>
        {/* Sales Trend Chart */}
        <div className={styles.chartContainer}>
          <div className={styles.chartTitle}>{chartTitle}</div>
          <div className={styles.bars}>
            {currentTrend.map((pt) => {
              const heightPct = Math.round((pt.salesValue / maxVal) * 100);
              return (
                <div key={pt.label} className={styles.barCol} title={`${pt.label}: Rs. ${pt.salesValue.toLocaleString()}`}>
                  <div
                    className={styles.barFill}
                    style={{ height: `${Math.max(heightPct, 4)}%` }}
                  />
                  <span className={styles.barMonth}>{pt.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Customers Leaderboard */}
        <div>
          <table className={styles.topCustomersTable}>
            <thead>
              <tr>
                <th className={styles.topTh}>Top customers</th>
                <th className={`${styles.topTh} ${styles.topTdRight}`}>Sales (Rs.)</th>
              </tr>
            </thead>
            <tbody>
              {topCustomers.map((cust) => (
                <tr
                  key={cust.id}
                  style={{ cursor: onSelectCustomer ? 'pointer' : 'default' }}
                  onClick={() => onSelectCustomer?.(cust.customerCode)}
                >
                  <td className={styles.topTd}>
                    <Link
                      href={`/reports/sales-receivables/${cust.customerCode}`}
                      style={{
                        fontWeight: 600,
                        color: 'var(--tt-brand-forest, #2e5a36)',
                        textDecoration: 'none',
                      }}
                      title={`View customer details for ${cust.name}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {cust.name} →
                    </Link>
                  </td>
                  <td className={`${styles.topTd} ${styles.topTdRight}`}>
                    {cust.salesFormatted}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
