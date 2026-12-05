'use client';

import styles from './InventoryHeader.module.css';

export function InventoryHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.topRow}>
        <div className={styles.breadcrumb}>
          <span className={styles.crumbParent}>Reports</span>
          <span className={styles.crumbSeparator}>/</span>
          <span className={styles.crumbCurrent}>Inventory &amp; Ageing</span>
        </div>
      </div>

      <div className={styles.titleRow}>
        <div>
          <h1 className={styles.title}>Inventory &amp; Ageing Report</h1>
          <p className={styles.subtitle}>
            Current stock of logs, work-in-progress and finished timber, with stock ageing.
          </p>
        </div>
      </div>
    </header>
  );
}
