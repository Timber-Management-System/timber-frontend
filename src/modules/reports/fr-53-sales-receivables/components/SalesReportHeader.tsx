'use client';

import styles from './SalesReportHeader.module.css';

interface SalesReportHeaderProps {
  lastUpdated?: string;
}

export function SalesReportHeader({
  lastUpdated = 'Updated 13 Nov 2026, 10:32',
}: SalesReportHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <div className={styles.breadcrumb}>
          <span>Reports</span>
          <span className={styles.crumbSeparator}>/</span>
          <span className={styles.crumbCurrent}>Sales &amp; Receivables</span>
        </div>

        <div className={styles.topRight}>
          <span className={styles.timestamp}>{lastUpdated}</span>
        </div>
      </div>

      <h1 className={styles.title}>Sales &amp; Receivables</h1>
      <p className={styles.subtitle}>
        Sales performance, unpaid invoices and customer balances.
      </p>
    </header>
  );
}
