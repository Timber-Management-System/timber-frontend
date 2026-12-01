'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import styles from './PaymentDetailsPage.module.css';

const payments = [
  {
    id: 'PAY-2026-001',
    supplier: 'Lanka Timber Suppliers',
    po: 'Not available',
    date: '2026-11-25',
    amount: 125000,
    method: 'Bank Transfer',
    status: 'Paid',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
  {
    id: 'PAY-2026-002',
    supplier: 'Green Wood Industries',
    po: 'Not available',
    date: '2026-11-24',
    amount: 85000,
    method: 'Cheque',
    status: 'Paid',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
  {
    id: 'PAY-2026-003',
    supplier: 'Forest Products Lanka',
    po: 'Not available',
    date: '2026-11-23',
    amount: 67500,
    method: 'Bank Transfer',
    status: 'Pending',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
  {
    id: 'PAY-2026-004',
    supplier: 'National Timber Mart',
    po: 'Not available',
    date: '2026-11-22',
    amount: 45000,
    method: 'Cash',
    status: 'Paid',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
  {
    id: 'PAY-2026-005',
    supplier: 'Prime Packaging Solutions',
    po: 'Not available',
    date: '2026-11-21',
    amount: 92000,
    method: 'Bank Transfer',
    status: 'Pending',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
  {
    id: 'PAY-2026-006',
    supplier: 'Ceylon Forest Resources',
    po: 'Not available',
    date: '2026-11-20',
    amount: 78000,
    method: 'Cheque',
    status: 'Paid',
    reference: 'Not available',
    notes: 'No payment notes available.',
  },
];

export function PaymentDetailsPage() {
  const params = useParams<{ paymentId: string }>();
  const payment = payments.find((item) => item.id === params.paymentId);

  if (!payment) {
    return (
      <div className={styles.page}>
        <PageHeader title="Payment Details" description="Supplier payment information" />
        <Card>
          <div className={styles.notFound}>
            <h2>Payment not found</h2>
            <p>The requested supplier payment could not be found.</p>
            <Link href="/procurement/goods-received/payments">
              <Button variant="secondary">Back to Payments</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Supplier Payment Details"
        description={`Complete payment information for ${payment.id}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received/payments">
          <Button variant="secondary">Back to Payments</Button>
        </Link>
      </div>

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>PAYMENT REFERENCE</span>
            <h2>{payment.id}</h2>
          </div>
          <span className={`${styles.status} ${payment.status === 'Paid' ? styles.paid : styles.pending}`}>
            {payment.status}
          </span>
        </div>

        <div className={styles.amountBox}>
          <span>Payment Amount</span>
          <strong>Rs. {payment.amount.toLocaleString('en-LK', { minimumFractionDigits: 2 })}</strong>
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span>Supplier</span>
            <strong>{payment.supplier}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Related Purchase Order</span>
            <strong>{payment.po}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Payment Date</span>
            <strong>{payment.date}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Payment Method</span>
            <strong>{payment.method}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Transaction Reference</span>
            <strong>{payment.reference}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Payment Status</span>
            <strong>{payment.status}</strong>
          </div>
        </div>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <h2>Payment Notes</h2>
        </div>
        <p className={styles.notes}>{payment.notes}</p>
      </Card>
    </div>
  );
}
