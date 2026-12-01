'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './RecordPaymentPage.module.css';

export function RecordPaymentPage() {
  const [supplier, setSupplier] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState('2026-11-29');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Bank Transfer');
  const [reference, setReference] = useState('');
  const [status, setStatus] = useState('Paid');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('Payment details validated successfully. Database saving will be connected when the API is available.');
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Record Supplier Payment"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Supplier Payments', href: '/procurement/goods-received/payments' },
          { label: 'Record Payment' },
        ]}
        description="Record a payment made to a supplier."
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card
          title="Payment Information"
          subtitle="Enter the supplier and purchase order details."
        >
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Supplier *</span>
              <select
                required
                value={supplier}
                onChange={(event) => setSupplier(event.target.value)}
              >
                <option value="">Select supplier</option>
                <option value="Lanka Timber Suppliers">Lanka Timber Suppliers</option>
                <option value="Green Wood Industries">Green Wood Industries</option>
                <option value="Forest Products Lanka">Forest Products Lanka</option>
                <option value="National Timber Mart">National Timber Mart</option>
                <option value="Prime Packaging Solutions">Prime Packaging Solutions</option>
                <option value="Ceylon Forest Resources">Ceylon Forest Resources</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>Related Purchase Order</span>
              <select
                value={poNumber}
                onChange={(event) => setPoNumber(event.target.value)}
              >
                <option value="">Select purchase order</option>
                <option value="PO-2026-001">PO-2026-001</option>
                <option value="PO-2026-002">PO-2026-002</option>
                <option value="PO-2026-003">PO-2026-003</option>
                <option value="PO-2026-004">PO-2026-004</option>
                <option value="PO-2026-005">PO-2026-005</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>Payment Date *</span>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(event) => setPaymentDate(event.target.value)}
              />
            </label>

            <label className={styles.field}>
              <span>Payment Amount (Rs.) *</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Enter payment amount"
              />
            </label>
          </div>
        </Card>

        <Card
          title="Payment Method & Status"
          subtitle="Provide the payment method and transaction reference."
        >
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Payment Method *</span>
              <select
                required
                value={method}
                onChange={(event) => setMethod(event.target.value)}
              >
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
                <option value="Cash">Cash</option>
                <option value="Online Transfer">Online Transfer</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>Payment Status *</span>
              <select
                required
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Transaction Reference</span>
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Enter cheque number or bank transaction reference"
              />
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Notes</span>
              <textarea
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add payment notes..."
              />
            </label>
          </div>
        </Card>

        {message && <div className={styles.message}>{message}</div>}

        <div className={styles.actions}>
          <Link
            href="/procurement/goods-received/payments"
            className={styles.cancelLink}
          >
            Cancel
          </Link>
          <Button type="submit">Save Payment</Button>
        </div>
      </form>
    </div>
  );
}
