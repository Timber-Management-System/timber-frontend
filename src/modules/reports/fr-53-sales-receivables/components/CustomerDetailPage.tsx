'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { fetchCustomerAccountDetail } from '../api/salesReportApi';
import type { CustomerAccountDetail } from '../types/salesReport.types';
import styles from './CustomerDetailPage.module.css';

interface CustomerDetailPageProps {
  customerId: string;
}

export function CustomerDetailPage({ customerId }: CustomerDetailPageProps) {
  const [data, setData] = useState<CustomerAccountDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchCustomerAccountDetail(customerId).then((res) => {
      if (!active) return;
      setData(res);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [customerId]);

  if (isLoading || !data) {
    return (
      <div className={styles.container}>
        <p style={{ padding: '3rem', textAlign: 'center', color: 'var(--tt-text-muted)' }}>
          Loading customer account details...
        </p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.breadcrumb}>
          <Link href="/reports/sales-receivables">Reports</Link>
          <span>/</span>
          <Link href="/reports/sales-receivables">Sales &amp; Receivables</Link>
          <span>/</span>
          <span style={{ color: 'var(--tt-text-primary)', fontWeight: 600 }}>
            {data.customerName}
          </span>
        </div>

        <div className={styles.titleRow}>
          <div>
            <h1 className={styles.title}>{data.customerName}</h1>
            <p className={styles.subtitle}>
              {data.customerCode} · {data.contact} · Payment terms {data.paymentTerms}
            </p>
          </div>

          <div className={styles.actions}>
            <Link href="/reports/sales-receivables" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" size="md">
                Back to report
              </Button>
            </Link>
            <Button variant="secondary" size="md" onClick={() => window.print()}>
              Export PDF
            </Button>
          </div>
        </div>
      </header>

      {/* Account Summary & Credit KPIs */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Account summary</h3>
        <div className={styles.kpiGrid}>
          <div className={styles.kpiItem}>
            <div className={styles.kpiLabel}>Credit limit</div>
            <div className={styles.kpiValue}>Rs. {data.creditLimit.toLocaleString()}</div>
          </div>
          <div className={styles.kpiItem}>
            <div className={styles.kpiLabel}>Outstanding</div>
            <div className={styles.kpiValue}>Rs. {data.outstanding.toLocaleString()}</div>
          </div>
          <div className={styles.kpiItem}>
            <div className={styles.kpiLabel}>Available credit</div>
            <div className={styles.kpiValue}>Rs. {data.availableCredit.toLocaleString()}</div>
          </div>
          <div className={styles.kpiItem}>
            <div className={styles.kpiLabel}>Overdue</div>
            <div className={styles.kpiValue} style={{ color: 'var(--tt-danger-700)' }}>
              Rs. {data.overdue.toLocaleString()}
            </div>
          </div>
        </div>

        {/* 5 Ageing Buckets */}
        <h4 style={{ fontSize: '0.8125rem', color: 'var(--tt-text-muted)', margin: '0 0 0.5rem 0' }}>
          Balance ageing (Days overdue)
        </h4>
        <div className={styles.ageingGrid}>
          <div className={styles.ageingCard}>
            <div className={styles.ageingLabel}>Not yet due</div>
            <div className={styles.ageingValue}>{data.balanceAgeing.notYetDue.toLocaleString()}</div>
          </div>
          <div className={styles.ageingCard}>
            <div className={styles.ageingLabel}>1–30 days</div>
            <div className={styles.ageingValue}>{data.balanceAgeing.days1_30.toLocaleString()}</div>
          </div>
          <div className={styles.ageingCard}>
            <div className={styles.ageingLabel}>31–60 days</div>
            <div className={styles.ageingValue}>{data.balanceAgeing.days31_60.toLocaleString()}</div>
          </div>
          <div className={styles.ageingCard}>
            <div className={styles.ageingLabel}>61–90 days</div>
            <div className={styles.ageingValue}>{data.balanceAgeing.days61_90.toLocaleString()}</div>
          </div>
          <div className={styles.ageingCard}>
            <div className={styles.ageingLabel}>90+ days</div>
            <div className={styles.ageingValue}>{data.balanceAgeing.days90Plus.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Section 1: Purchases */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Purchases (3 of 8 orders)</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>Order</th>
                <th className={styles.th}>Date</th>
                <th className={styles.th}>Species</th>
                <th className={styles.th}>Product (furniture &amp; size)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Quantity</th>
                <th className={`${styles.th} ${styles.thRight}`}>Value (Rs.)</th>
                <th className={styles.th}>Invoice</th>
                <th className={styles.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.purchases.map((p) => (
                <tr key={p.orderNo}>
                  <td className={styles.td} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {p.orderNo}
                  </td>
                  <td className={styles.td}>{p.date}</td>
                  <td className={styles.td}>{p.species}</td>
                  <td className={styles.td}>{p.product}</td>
                  <td className={`${styles.td} ${styles.tdRight}`}>{p.quantityM3.toFixed(1)}</td>
                  <td className={`${styles.td} ${styles.tdRight}`}>{p.value.toLocaleString()}</td>
                  <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>{p.invoiceNo}</td>
                  <td className={styles.td}>
                    <span className={`${styles.badge} ${p.status === 'Paid' ? styles.badgePaid : styles.badgeOverdue}`}>
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Payments */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Payments (3 of 6 receipts)</h3>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>Receipt</th>
                <th className={styles.th}>Date</th>
                <th className={styles.th}>Method</th>
                <th className={styles.th}>Invoice</th>
                <th className={`${styles.th} ${styles.thRight}`}>Amount (Rs.)</th>
                <th className={styles.th}>Recorded by</th>
              </tr>
            </thead>
            <tbody>
              {data.payments.map((r) => (
                <tr key={r.receiptNo}>
                  <td className={styles.td} style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {r.receiptNo}
                  </td>
                  <td className={styles.td}>{r.date}</td>
                  <td className={styles.td}>{r.method}</td>
                  <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>{r.invoiceNo}</td>
                  <td className={`${styles.td} ${styles.tdRight}`}>{r.amount.toLocaleString()}</td>
                  <td className={styles.td}>{r.recordedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Payment Schedule */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>
          Payment schedule
        </h3>
        <p style={{ fontSize: '0.75rem', color: 'var(--tt-text-muted)', margin: '-0.5rem 0 0.75rem 0' }}>
          Optional · installments need confirmation with the Customer &amp; Sales team
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>Invoice</th>
                <th className={styles.th}>Installment</th>
                <th className={styles.th}>Due date</th>
                <th className={`${styles.th} ${styles.thRight}`}>Amount (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Paid (Rs.)</th>
                <th className={`${styles.th} ${styles.thRight}`}>Balance (Rs.)</th>
                <th className={styles.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.paymentSchedule.map((ps, idx) => (
                <tr key={idx}>
                  <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>{ps.invoiceNo}</td>
                  <td className={styles.td}>{ps.installmentNo}</td>
                  <td className={styles.td}>{ps.dueDate}</td>
                  <td className={`${styles.td} ${styles.tdRight}`}>{ps.amount.toLocaleString()}</td>
                  <td className={`${styles.td} ${styles.tdRight}`}>{ps.paid.toLocaleString()}</td>
                  <td className={`${styles.td} ${styles.tdRight}`} style={{ fontWeight: 600 }}>
                    {ps.balance.toLocaleString()}
                  </td>
                  <td className={styles.td}>
                    <span className={`${styles.badge} ${ps.status.startsWith('Paid') ? styles.badgePaid : styles.badgeOverdue}`}>
                      {ps.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className={styles.totalsBar}>
          <span>Total purchases: <strong>Rs. {data.totals.totalPurchases.toLocaleString()}</strong></span>
          <span>Total paid: <strong>Rs. {data.totals.totalPaid.toLocaleString()}</strong></span>
          <span>Balance: <strong style={{ color: 'var(--tt-danger-700)' }}>Rs. {data.totals.balance.toLocaleString()}</strong></span>
        </div>
      </div>
    </div>
  );
}
