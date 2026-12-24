'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { DataTable } from '@/shared/components/ui/DataTable';
import { createGrn, listOutstandingLines } from '../api/goods-received.api';
import { listPurchaseOrders } from '@/modules/procurement/fr-44-suppliers-purchase-orders/api/procurement.api';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import { companyToday } from '@/shared/lib/dates';
import styles from './AddGRNPage.module.css';

export function AddGRNPage() {
  const [poNumber, setPoNumber] = useState('');
  const [receivedDate, setReceivedDate] = useState(companyToday());
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('Received');
  const [entries, setEntries] = useState<Record<string, { received: string; rejected: string; reason: string }>>({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const { data: orders, error: ordersError } = useRecord(listPurchaseOrders);
  const { data: lines } = useRecord(() => listOutstandingLines(poNumber), poNumber);
  const approved = (orders ?? []).filter((order) => order.status === 'Approved');

  function setEntry(id: string, field: 'received' | 'rejected' | 'reason', value: string) {
    setEntries((current) => ({
      ...current,
      [id]: { ...(current[id] ?? { received: '', rejected: '', reason: '' }), [field]: value },
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const delivered = (lines ?? [])
      .map((line) => ({
        poLineId: line.id,
        received: Number(entries[line.id]?.received) || 0,
        rejected: Number(entries[line.id]?.rejected) || 0,
        rejectReason: entries[line.id]?.reason ?? '',
        outstanding: line.ordered - line.received,
      }))
      .filter((line) => line.received > 0 || line.rejected > 0);
    if (delivered.length === 0) {
      setMessage('Enter the quantity received on at least one item.');
      return;
    }
    if (delivered.some((line) => line.received > line.outstanding)) {
      setMessage('You cannot receive more than is still outstanding.');
      return;
    }
    setSaving(true);
    setMessage('');
    createGrn({ poId: poNumber, receivedDate, reference, notes, post: status === 'Received', lines: delivered }).then(
      (id) => router.push(`/procurement/goods-received/${id}`),
      (failure: unknown) => {
        setMessage(errorText(failure));
        setSaving(false);
      },
    );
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
                {approved.map((order) => (
                  <option key={order.id} value={order.id}>{order.number} - {order.supplier}</option>
                ))}
              </select>
              <small>{ordersError ?? 'Only approved purchase orders are listed.'}</small>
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
          <DataTable caption="Ordered items" minWidth={640} pageSize={false}>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Outstanding</th>
                <th scope="col">Received</th>
                <th scope="col">Rejected</th>
                <th scope="col">Reason for rejection</th>
              </tr>
            </thead>
            <tbody>
              {(lines ?? []).map((line) => (
                <tr key={line.id}>
                  <td>
                    {line.name}
                    {!line.inStock && <div><small>Not linked to a stock item, so stock is not changed.</small></div>}
                  </td>
                  <td>{line.ordered - line.received} {line.unit}</td>
                  <td>
                    <input type="number" min="0" step="0.001" max={line.ordered - line.received} aria-label={`Received, ${line.name}`} value={entries[line.id]?.received ?? ''} onChange={(event) => setEntry(line.id, 'received', event.target.value)} />
                  </td>
                  <td>
                    <input type="number" min="0" step="0.001" aria-label={`Rejected, ${line.name}`} value={entries[line.id]?.rejected ?? ''} onChange={(event) => setEntry(line.id, 'rejected', event.target.value)} />
                  </td>
                  <td>
                    <input aria-label={`Reason for rejection, ${line.name}`} value={entries[line.id]?.reason ?? ''} onChange={(event) => setEntry(line.id, 'reason', event.target.value)} />
                  </td>
                </tr>
              ))}
              {(lines ?? []).length === 0 && (
                <tr>
                  <td colSpan={5}>Select a purchase order to see its items.</td>
                </tr>
              )}
            </tbody>
          </DataTable>
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>GRN Status *</span>
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="Received">Received (post to stock)</option>
                <option value="Pending">Pending (save as draft)</option>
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
          <Button type="submit" disabled={saving}>Save GRN</Button>
        </div>
      </form>
    </div>
  );
}
