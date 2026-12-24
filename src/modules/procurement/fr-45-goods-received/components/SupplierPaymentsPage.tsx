'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { api } from '@/shared/lib/api-client';
import styles from './SupplierPaymentsPage.module.css';

type PaymentStatus = 'Paid' | 'Pending';

type SupplierPayment = {
  id: string;
  supplier: string;
  date: string;
  method: string;
  amount: number;
  status: PaymentStatus;
};

interface Supplier {
  id: number | string;
  name: string;
}

function unwrap(value: any): any {
  return value?.data ?? value;
}

function getItems(value: any): any[] {
  const result = unwrap(value);
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.items)) return result.items;
  if (Array.isArray(result?.content)) return result.content;
  return [];
}

function formatMethod(method: string): string {
  const labels: Record<string, string> = {
    BANK_TRANSFER: 'Bank Transfer',
    CHEQUE: 'Cheque',
    CASH: 'Cash',
    ONLINE_TRANSFER: 'Online Transfer',
  };

  return labels[method] ?? method;
}

export function SupplierPaymentsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [paymentResponse, supplierResponse] = await Promise.all([
        api.get('/procurement/supplier-payments?page=1&pageSize=100'),
        api.get('/procurement/suppliers?page=1&pageSize=100'),
      ]);

      const supplierItems = getItems(supplierResponse) as Supplier[];
      const supplierMap = new Map(
        supplierItems.map((item) => [String(item.id), item.name]),
      );

      const paymentItems = getItems(paymentResponse);

      const mappedPayments: SupplierPayment[] = paymentItems.map((item: any) => ({
        id: String(item.id),
        supplier:
          supplierMap.get(String(item.supplierId)) ??
          `Supplier #${item.supplierId}`,
        date: item.paymentDate ?? '',
        method: formatMethod(item.paymentMethod ?? ''),
        amount: Number(item.amountLkr ?? 0),
        status: String(item.status).toUpperCase() === 'PAID' ? 'Paid' : 'Pending',
      }));

      setPayments(mappedPayments);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load supplier payments.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const filteredPayments = useMemo(() => {
    const term = search.toLowerCase();

    return payments.filter((payment) => {
      const matchesSearch =
        payment.id.toLowerCase().includes(term) ||
        payment.supplier.toLowerCase().includes(term);

      const matchesStatus =
        status === 'All Statuses' || payment.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [payments, search, status]);

  const totalAmount = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const paidPayments = payments.filter((payment) => payment.status === 'Paid');
  const pendingPayments = payments.filter((payment) => payment.status === 'Pending');
  const paidAmount = paidPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const pendingAmount = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  function formatAmount(amount: number) {
    return `Rs. ${amount.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Supplier Payments"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Supplier Payments' },
        ]}
        description="View and manage payments made to suppliers."
        actions={
          <Link href="/procurement/goods-received/payments/create" className={styles.addLink}>
            <Icon name="plus" size={17} />
            Record Payment
          </Link>
        }
      />

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total Payments</span>
          <strong className={styles.statValue}>{payments.length}</strong>
          <span className={styles.statHint}>All supplier payment records</span>
        </Card>

        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total Paid Amount</span>
          <strong className={styles.statValue}>{formatAmount(paidAmount)}</strong>
          <span className={styles.statHint}>{paidPayments.length} completed payments</span>
        </Card>

        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Pending Payments</span>
          <strong className={styles.statValue}>{formatAmount(pendingAmount)}</strong>
          <span className={styles.statHint}>{pendingPayments.length} awaiting payment</span>
        </Card>
      </div>

      <Card className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <label className={styles.field}>
            <span>Search Payment / Supplier</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Enter payment reference or supplier"
            />
          </label>

          <label className={styles.field}>
            <span>Payment Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              <option>Paid</option>
              <option>Pending</option>
            </select>
          </label>

          <div className={styles.filterActions}>
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setStatus('All Statuses');
              }}
            >
              Reset Filters
            </Button>
          </div>
        </div>
      </Card>

      {error && (
        <Card>
          <p>{error}</p>
          <Button onClick={() => void loadPayments()}>Retry</Button>
        </Card>
      )}

      <Card
        className={styles.tableCard}
        title="Payment Records"
        subtitle={
          loading
            ? 'Loading payment records...'
            : `${filteredPayments.length} payment records`
        }
      >
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Payment Reference</th>
                <th>Supplier</th>
                <th>Payment Date</th>
                <th>Payment Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((payment) => (
                <tr key={payment.id}>
                  <td className={styles.idCell}>{payment.id}</td>
                  <td className={styles.supplierName}>{payment.supplier}</td>
                  <td>
                    {payment.date
                      ? new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '-'}
                  </td>
                  <td>{payment.method}</td>
                  <td className={styles.amount}>{formatAmount(payment.amount)}</td>
                  <td>
                    <Badge tone={payment.status === 'Paid' ? 'ok' : 'warn'}>
                      {payment.status}
                    </Badge>
                  </td>
                  <td>
                    <Link
                      href={`/procurement/goods-received/payments/${payment.id}`}
                      className={styles.actionLink}
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}

              {!loading && filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
