'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import styles from './PaymentDetailsPage.module.css';
import { api } from '@/shared/lib/api-client';

type Payment = {
  id: number;
  paymentRef: string;
  supplierId: number;
  poId?: number | null;
  paymentDate: string;
  amountLkr: number;
  paymentMethod: string;
  status: string;
  transactionReference?: string;
  notes?: string;
};

type Supplier = {
  id: number;
  supplierName?: string;
  name?: string;
  supplierCode?: string;
};

function unwrap(value: any): any {
  return value?.data ?? value;
}

export function PaymentDetailsPage() {
  const params = useParams<{ paymentId: string }>();

  const [payment, setPayment] = useState<Payment | null>(null);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [poNumber, setPoNumber] = useState('Not available');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get(
        `/procurement/supplier-payments/${params.paymentId}`
      );

      const record = unwrap(response) as Payment;

      if (!record?.id) {
        throw new Error('Payment record could not be found.');
      }

      setPayment(record);

      const requests: Promise<any>[] = [
        api.get(`/procurement/suppliers/${record.supplierId}`),
      ];

      if (record.poId) {
        requests.push(
          api.get(`/procurement/purchase-orders/${record.poId}`)
        );
      }

      const results = await Promise.all(requests);
      setSupplier(unwrap(results[0]) as Supplier);

      if (record.poId) {
        const po = unwrap(results[1]);
        setPoNumber(
          po?.poNumber ?? po?.poNo ?? po?.orderNumber ?? `PO #${record.poId}`
        );
      } else {
        setPoNumber('Not linked');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load payment details.'
      );
    } finally {
      setLoading(false);
    }
  }, [params.paymentId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const formatMethod = (method: string) =>
    method.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (char) =>
      char.toUpperCase()
    );

  const formatAmount = (amount: number) =>
    Number(amount).toLocaleString('en-LK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  if (loading) {
    return (
      <div className={styles.page}>
        <PageHeader title="Payment Details" description="Loading supplier payment..." />
        <Card>
          <p>Loading payment information...</p>
        </Card>
      </div>
    );
  }

  if (!payment) {
    return (
      <div className={styles.page}>
        <PageHeader title="Payment Details" description="Supplier payment information" />
        <Card>
          <div className={styles.notFound}>
            <h2>Unable to load payment</h2>
            <p>{error || 'The requested supplier payment could not be found.'}</p>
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
        description={`Complete payment information for ${payment.paymentRef}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received/payments">
          <Button variant="secondary">Back to Payments</Button>
        </Link>
      </div>

      {error && (
        <Card>
          <p role="alert">{error}</p>
        </Card>
      )}

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>PAYMENT REFERENCE</span>
            <h2>{payment.paymentRef}</h2>
          </div>
          <span
            className={`${styles.status} ${
              payment.status === 'PAID' ? styles.paid : styles.pending
            }`}
          >
            {payment.status}
          </span>
        </div>

        <div className={styles.amountBox}>
          <span>Payment Amount</span>
          <strong>
            Rs. {formatAmount(payment.amountLkr)}
          </strong>
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span>Supplier</span>
            <strong>
              {supplier?.supplierName ??
                supplier?.name ??
                supplier?.supplierCode ??
                `Supplier #${payment.supplierId}`}
            </strong>
          </div>
          <div className={styles.infoItem}>
            <span>Related Purchase Order</span>
            <strong>{poNumber}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Payment Date</span>
            <strong>{payment.paymentDate}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Payment Method</span>
            <strong>{formatMethod(payment.paymentMethod)}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Transaction Reference</span>
            <strong>{payment.transactionReference || 'Not available'}</strong>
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
        <p className={styles.notes}>
          {payment.notes || 'No payment notes available.'}
        </p>
      </Card>
    </div>
  );
}
