'use client';

import { Button } from '@/shared/components/ui/Button';
import type { CustomerStatementData } from '../types/salesReport.types';
import styles from './CustomerStatementModal.module.css';

interface CustomerStatementModalProps {
  statement: CustomerStatementData | null;
  isOpen: boolean;
  onClose: () => void;
}

export function CustomerStatementModal({
  statement,
  isOpen,
  onClose,
}: CustomerStatementModalProps) {
  if (!isOpen || !statement) return null;

  return (
    <div className={styles.backdrop} onClick={onClose} role="dialog" aria-modal="true">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>
              Customer Statement · {statement.customerCode}
            </h2>
            {statement.isOverLimit ? (
              <span className={styles.badgeOver}>Over limit</span>
            ) : (
              <span className={styles.badgeWithin}>Within limit</span>
            )}
          </div>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {/* Over-limit Warning Banner if applicable */}
          {statement.isOverLimit && (
            <div className={styles.warningBanner}>
              <div className={styles.warningTitle}>
                Over credit limit by Rs. {statement.overLimitAmount?.toLocaleString()}.
              </div>
              <div className={styles.warningSub}>
                New dispatches require managerial approval.
              </div>
            </div>
          )}

          {/* Customer Metadata */}
          <div className={styles.detailsGrid}>
            <div className={styles.detailCol}>
              <span className={styles.detailLabel}>Customer</span>
              <span className={styles.detailValue}>{statement.customerName}</span>
            </div>
            <div className={styles.detailCol}>
              <span className={styles.detailLabel}>Contact</span>
              <span className={styles.detailValue}>{statement.contact}</span>
            </div>
            <div className={styles.detailCol}>
              <span className={styles.detailLabel}>Payment terms</span>
              <span className={styles.detailValue}>{statement.paymentTerms}</span>
            </div>
            <div className={styles.detailCol}>
              <span className={styles.detailLabel}>Currency</span>
              <span className={styles.detailValue}>{statement.currency}</span>
            </div>
          </div>

          {/* Credit Summary */}
          <div className={styles.creditSummary}>
            <div className={styles.creditBox}>
              <div className={styles.creditBoxLabel}>Credit limit</div>
              <div className={styles.creditBoxValue}>
                Rs. {statement.creditLimit.toLocaleString()}
              </div>
            </div>
            <div className={styles.creditBox}>
              <div className={styles.creditBoxLabel}>Outstanding</div>
              <div className={styles.creditBoxValue} style={{ color: statement.isOverLimit ? 'var(--tt-danger-700)' : 'inherit' }}>
                Rs. {statement.outstanding.toLocaleString()}
              </div>
            </div>
            <div className={styles.creditBox}>
              <div className={styles.creditBoxLabel}>Available credit</div>
              <div className={styles.creditBoxValue}>
                Rs. {statement.availableCredit.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Balance Ageing 5 Buckets */}
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--tt-text-muted)', marginBottom: '0.35rem' }}>
              Balance ageing (Days overdue)
            </div>
            <div className={styles.ageingRow}>
              <div className={styles.ageingItem}>
                <div className={styles.ageingLabel}>Not yet due</div>
                <div className={styles.ageingValue}>
                  {statement.balanceAgeing.notYetDue.toLocaleString()}
                </div>
              </div>
              <div className={styles.ageingItem}>
                <div className={styles.ageingLabel}>1–30</div>
                <div className={styles.ageingValue}>
                  {statement.balanceAgeing.days1_30.toLocaleString()}
                </div>
              </div>
              <div className={styles.ageingItem}>
                <div className={styles.ageingLabel}>31–60</div>
                <div className={styles.ageingValue}>
                  {statement.balanceAgeing.days31_60.toLocaleString()}
                </div>
              </div>
              <div className={styles.ageingItem}>
                <div className={styles.ageingLabel}>61–90</div>
                <div className={styles.ageingValue}>
                  {statement.balanceAgeing.days61_90.toLocaleString()}
                </div>
              </div>
              <div className={styles.ageingItem}>
                <div className={styles.ageingLabel}>90+</div>
                <div className={styles.ageingValue}>
                  {statement.balanceAgeing.days90Plus.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Transactions Ledger */}
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--tt-text-muted)', marginBottom: '0.35rem' }}>
              Transactions
            </div>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Date</th>
                  <th className={styles.th}>Document</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Debit</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Credit</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Balance</th>
                </tr>
              </thead>
              <tbody>
                {statement.transactions.map((tx, idx) => (
                  <tr key={idx}>
                    <td className={styles.td}>{tx.date}</td>
                    <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>
                      {tx.documentNo}
                    </td>
                    <td className={`${styles.td} ${styles.tdRight}`}>
                      {tx.debit !== null ? tx.debit.toLocaleString() : '—'}
                    </td>
                    <td className={`${styles.td} ${styles.tdRight}`}>
                      {tx.credit !== null ? tx.credit.toLocaleString() : '—'}
                    </td>
                    <td className={`${styles.td} ${styles.tdRight}`} style={{ fontWeight: 600 }}>
                      {tx.balance.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className={styles.footer} style={{ justifyContent: 'flex-end' }}>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="secondary" size="md" onClick={() => window.print()}>
              Export PDF
            </Button>
            <Button variant="secondary" size="md" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
