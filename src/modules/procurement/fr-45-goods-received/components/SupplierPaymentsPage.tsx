'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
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

const initialPayments: SupplierPayment[] = [
  { id: 'PAY-2026-001', supplier: 'Lanka Timber Suppliers', date: '2026-11-25', method: 'Bank Transfer', amount: 125000, status: 'Paid' },
  { id: 'PAY-2026-002', supplier: 'Green Wood Industries', date: '2026-11-24', method: 'Cheque', amount: 85000, status: 'Paid' },
  { id: 'PAY-2026-003', supplier: 'Forest Products Lanka', date: '2026-11-23', method: 'Bank Transfer', amount: 67500, status: 'Pending' },
  { id: 'PAY-2026-004', supplier: 'National Timber Mart', date: '2026-11-22', method: 'Cash', amount: 45000, status: 'Paid' },
  { id: 'PAY-2026-005', supplier: 'Prime Packaging Solutions', date: '2026-11-21', method: 'Bank Transfer', amount: 92000, status: 'Pending' },
  { id: 'PAY-2026-006', supplier: 'Ceylon Forest Resources', date: '2026-11-20', method: 'Cheque', amount: 78000, status: 'Paid' },
];

export function SupplierPaymentsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [payments] = useState(initialPayments);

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
  const pendingAmount = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  function formatAmount(amount: number) {
    return `Rs. ${amount.toLocaleString('en-US')}`;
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
          <strong className={styles.statValue}>{formatAmount(totalAmount - pendingAmount)}</strong>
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
            <Button variant="secondary" onClick={() => { setSearch(''); setStatus('All Statuses'); }}>
              Reset Filters
            </Button>
          </div>
        </div>
      </Card>

      <Card className={styles.tableCard} title="Payment Records" subtitle={`${filteredPayments.length} payment records`}>
        <DataTable caption="Payment records" minWidth={760}>
            <thead>
              <tr>
                <th scope="col">Payment Reference</th>
                <th scope="col">Supplier</th>
                <th scope="col">Payment Date</th>
                <th scope="col">Payment Method</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((payment) => (
                <tr key={payment.id}>
                  <td className={tableStyles.mono}>{payment.id}</td>
                  <td className={styles.supplierName}>{payment.supplier}</td>
                  <td>{new Date(`${payment.date}T00:00:00`).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}</td>
                  <td>{payment.method}</td>
                  <td className={tableStyles.num}>{formatAmount(payment.amount)}</td>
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

              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </DataTable>
      </Card>
    </div>
  );
}
