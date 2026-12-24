'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { getPayment, markPaymentPaid } from '../api/goods-received.api';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import styles from './PaymentDetailsPage.module.css';

export function PaymentDetailsPage() {
  const { paymentId } = useParams<{ paymentId: string }>();
  const { data: payment, error, loading, reload } = useRecord(() => getPayment(paymentId), paymentId);
  const canApprove = usePermission('procurement', 'A');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!payment) {
    return (
      <div className={styles.page}>
        <PageHeader title="Payment Details" description="Supplier payment information" />
        <Card>
          <div className={styles.notFound}>
            <h2>{loading ? 'Loading…' : 'Payment not found'}</h2>
            <p>{error}</p>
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
        description={`Complete payment information for ${payment.number}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received/payments">
          <Button variant="secondary">Back to Payments</Button>
        </Link>
        {payment.status === 'Pending' && canApprove && (
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setMessage('');
              markPaymentPaid(payment)
                .then(reload, (failure: unknown) => setMessage(errorText(failure)))
                .finally(() => setBusy(false));
            }}
          >
            Mark as Paid
          </Button>
        )}
      </div>
      {message && <p role="alert">{message}</p>}

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>PAYMENT REFERENCE</span>
            <h2>{payment.number}</h2>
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
            <strong>{payment.poNumber || 'Not linked'}</strong>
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
            <strong>{payment.reference || 'Not provided'}</strong>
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
        <p className={styles.notes}>{payment.notes || 'No notes.'}</p>
      </Card>
    </div>
  );
}
