'use client';

import { useState } from 'react';
import type { ProductGroupBy, ProductSalesRow } from '../types/salesReport.types';
import styles from './SalesByProductTable.module.css';

interface SalesByProductTableProps {
  products: ProductSalesRow[];
  isLoading: boolean;
}

export function SalesByProductTable({ products, isLoading }: SalesByProductTableProps) {
  const [groupBy, setGroupBy] = useState<ProductGroupBy>('PRODUCT');

  if (isLoading) {
    return (
      <div className={styles.card}>
        <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tt-text-muted)' }}>
          Loading sales by product and timber dimensions...
        </div>
      </div>
    );
  }

  const totalQty = products.reduce((sum, p) => sum + p.quantityM3, 0);
  const totalSales = products.reduce((sum, p) => sum + p.salesAmount, 0);
  const avgPrice = totalQty > 0 ? Math.round(totalSales / totalQty) : 0;

  // Species-level dynamic aggregation
  const speciesMap = new Map<
    string,
    { species: string; quantityM3: number; salesAmount: number }
  >();

  products.forEach((p) => {
    const existing = speciesMap.get(p.species);
    if (existing) {
      existing.quantityM3 += p.quantityM3;
      existing.salesAmount += p.salesAmount;
    } else {
      speciesMap.set(p.species, {
        species: p.species,
        quantityM3: p.quantityM3,
        salesAmount: p.salesAmount,
      });
    }
  });

  const speciesList = Array.from(speciesMap.values()).map((s) => ({
    ...s,
    avgPrice: s.quantityM3 > 0 ? Math.round(s.salesAmount / s.quantityM3) : 0,
    shareOfSales: totalSales > 0 ? ((s.salesAmount / totalSales) * 100).toFixed(1) : '0',
  }));

  return (
    <div className={styles.card}>
      <div className={styles.headerRow}>
        <h3 className={styles.title}>
          {groupBy === 'PRODUCT' ? 'Sales by product' : 'Sales by species'}
        </h3>
        <div className={styles.toggleRow}>
          <span>Group by</span>
          <button
            type="button"
            className={`${styles.toggleBtn} ${groupBy === 'PRODUCT' ? styles.toggleBtnActive : ''}`}
            onClick={() => setGroupBy('PRODUCT')}
          >
            By product
          </button>
          <button
            type="button"
            className={`${styles.toggleBtn} ${groupBy === 'SPECIES' ? styles.toggleBtnActive : ''}`}
            onClick={() => setGroupBy('SPECIES')}
          >
            By species
          </button>
        </div>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            {groupBy === 'PRODUCT' ? (
              <tr>
                <th className={styles.th}>Product</th>
                <th className={styles.th}>Category</th>
                <th className={styles.th}>Species</th>
                <th className={styles.th}>Grade</th>
                <th className={styles.th}>Dimensions (mm)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Quantity</th>
                <th className={`${styles.th} ${styles.thRight}`}>Sales (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Avg price (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Share of sales</th>
              </tr>
            ) : (
              <tr>
                <th className={styles.th}>Species</th>
                <th className={`${styles.th} ${styles.thRight}`}>Total items</th>
                <th className={`${styles.th} ${styles.thRight}`}>Sales (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Avg price (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Share of sales</th>
              </tr>
            )}
          </thead>
          <tbody>
            {groupBy === 'PRODUCT'
              ? products.map((row) => (
                  <tr key={row.id} className={styles.tr}>
                    <td className={styles.td}>
                      <strong>{row.productName}</strong>
                    </td>
                    <td className={styles.td}>
                      <span
                        style={{
                          fontSize: '0.6875rem',
                          background: 'var(--tt-surface-muted, #f0f0f0)',
                          padding: '0.15rem 0.4rem',
                          borderRadius: '3px',
                        }}
                      >
                        {row.category}
                      </span>
                    </td>
                    <td className={styles.td}>{row.species}</td>
                    <td className={styles.td}>{row.grade}</td>
                    <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>
                      {row.size}
                    </td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{row.quantityM3.toFixed(0)}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{row.salesAmount.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{row.avgPricePerM3.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{row.shareOfSalesPct}%</td>
                  </tr>
                ))
              : speciesList.map((sp) => (
                  <tr key={sp.species} className={styles.tr}>
                    <td className={styles.td}>
                      <strong>{sp.species}</strong>
                    </td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{sp.quantityM3.toFixed(0)}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{sp.salesAmount.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{sp.avgPrice.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{sp.shareOfSales}%</td>
                  </tr>
                ))}

            {/* Total Row */}
            <tr className={styles.totalRow}>
              <td className={styles.td} colSpan={groupBy === 'PRODUCT' ? 5 : 1}>
                Total
              </td>
              <td className={`${styles.td} ${styles.tdRight}`}>{totalQty.toFixed(0)}</td>
              <td className={`${styles.td} ${styles.tdRight}`}>{totalSales.toLocaleString()}</td>
              <td className={`${styles.td} ${styles.tdRight}`}>{avgPrice.toLocaleString()}</td>
              <td className={`${styles.td} ${styles.tdRight}`}>100%</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
