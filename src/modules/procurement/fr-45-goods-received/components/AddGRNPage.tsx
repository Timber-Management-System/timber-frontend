'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './AddGRNPage.module.css';

export function AddGRNPage() {
  const [poNumber, setPoNumber] = useState('');
  const [receivedDate, setReceivedDate] = useState('2026-11-29');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('Received');
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('GRN details validated successfully. Database saving will be connected when the API is available.');
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Add Goods Received Note"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Goods Received Notes', href: '/procurement/goods-received' },
          { label: 'Add GRN' },
        ]}
        description="Record goods received against a supplier purchase order."
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card title="Purchase Order Information" subtitle="Select the purchase order related to this delivery.">
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Purchase Order Number *</span>
              <select required value={poNumber} onChange={(event) => setPoNumber(event.target.value)}>
                <option value="">Select purchase order</option>
                <option value="PO-2026-001">PO-2026-001 — Lanka Timber Suppliers</option>
                <option value="PO-2026-002">PO-2026-002 — Green Wood Industries</option>
                <option value="PO-2026-003">PO-2026-003 — Forest Products Lanka</option>
                <option value="PO-2026-004">PO-2026-004 — National Timber Mart</option>
                <option value="PO-2026-005">PO-2026-005 — Prime Packaging Solutions</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>Received Date *</span>
              <input type="date" required value={receivedDate} onChange={(event) => setReceivedDate(event.target.value)} />
            </label>

            <label className={styles.field}>
              <span>Delivery Reference / Note</span>
              <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter delivery reference" />
            </label>
          </div>
        </Card>

        <Card title="Goods Received Details" subtitle="Enter the quantity and condition of goods received.">
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Received Quantity *</span>
              <input type="number" min="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Enter quantity" />
            </label>

            <label className={styles.field}>
              <span>GRN Status *</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="Received">Received</option>
                <option value="Pending">Pending</option>
              </select>
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Notes</span>
              <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add any notes about this delivery..." />
            </label>
          </div>
        </Card>

        {message && <div className={styles.message}>{message}</div>}

        <div className={styles.actions}>
          <Link href="/procurement/goods-received" className={styles.cancelLink}>Cancel</Link>
          <Button type="submit">Save GRN</Button>
        </div>
      </form>
    </div>
  );
}
