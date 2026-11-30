'use client';

import type { ReceivablesAgeingBucket } from '../types/salesReport.types';
import styles from './ReceivablesAgeingSection.module.css';

interface ReceivablesAgeingSectionProps {
  buckets: ReceivablesAgeingBucket[];
  isLoading: boolean;
}

export function ReceivablesAgeingSection({
  buckets,
  isLoading,
}: ReceivablesAgeingSectionProps) {
  if (isLoading) {
    return (
      <div className={styles.section}>
        <div style={{ height: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tt-text-muted)' }}>
          Loading receivables ageing buckets...
        </div>
      </div>
    );
  }

  return (
    <section className={styles.section} aria-label="Receivables Ageing">
      <div className={styles.headerRow}>
        <h3 className={styles.title}>Receivables ageing</h3>
        <span className={styles.meta}>Days overdue · Outstanding Rs. 1.8M</span>
      </div>

      <div className={styles.cardsGrid}>
        {buckets.map((b) => (
          <div
            key={b.id}
            className={`${styles.card} ${b.tone === 'warn' ? styles.toneWarn : b.tone === 'crit' ? styles.toneCrit : ''}`}
          >
            <div className={styles.cardLabel}>{b.title}</div>
            <div className={styles.cardAmount}>{b.amountFormatted}</div>
            <div className={styles.cardInvoices}>
              {b.invoiceCount} {b.invoiceCount === 1 ? 'invoice' : 'invoices'}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
