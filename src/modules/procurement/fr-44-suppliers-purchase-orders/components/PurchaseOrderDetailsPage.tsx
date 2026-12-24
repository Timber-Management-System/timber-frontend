'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { changeOrderStatus, getPurchaseOrder, type OrderAction } from '../api/procurement.api';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import styles from './PurchaseOrderDetailsPage.module.css';

const money = (value: number) => `Rs. ${value.toLocaleString('en-LK')}`;
const date = (value: string) => !value ? '—' : new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const tone = (status: string): 'warn' | 'ok' | 'neutral' | 'crit' => {
  if (status === 'Pending') return 'warn';
  if (status === 'Completed') return 'ok';
  if (status === 'Cancelled') return 'crit';
  return 'neutral';
};

export function PurchaseOrderDetailsPage() {
  const { poId } = useParams<{ poId: string }>();
  const { data, error, loading, reload } = useRecord(() => getPurchaseOrder(poId), poId);
  const canUpdate = usePermission('procurement', 'U');
  const canApprove = usePermission('procurement', 'A');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!data) {
    return (
      <main className={styles.page}>
        <Card>
          <h2>{loading ? 'Loading…' : 'Purchase Order Not Found'}</h2>
          <p>{error}</p>
          <Link href="/procurement/suppliers-purchase-orders">Back to Purchase Orders</Link>
        </Card>
      </main>
    );
  }

  const { order, supplier, items } = data;
  const open = order.status === 'Draft' || order.status === 'Pending' || order.status === 'Approved';

  function run(action: OrderAction) {
    setBusy(true);
    setMessage('');
    changeOrderStatus(order, action, reason.trim() || undefined)
      .then(
        () => {
          setReason('');
          reload();
        },
        (failure: unknown) => setMessage(errorText(failure)),
      )
      .finally(() => setBusy(false));
  }

  return (
    <main className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Purchase Orders', href: '/procurement/suppliers-purchase-orders' },
          { label: order.number },
        ]}
        title="Purchase Order Details"
        description="View the complete information for this purchase order."
        actions={<Badge tone={tone(order.status)}>{order.status}</Badge>}
      />

      <Card className={styles.card}>
        <div className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>PURCHASE ORDER NUMBER</span>
            <h2>{order.number}</h2>
          </div>
          <Badge tone={tone(order.status)}>{order.status}</Badge>
        </div>

        <div className={styles.infoGrid}>
          <div><span>Order Date</span><strong>{date(order.orderDate)}</strong></div>
          <div><span>Expected Delivery Date</span><strong>{date(order.expectedDate)}</strong></div>
          <div><span>Supplier</span><strong>{order.supplier}</strong></div>
          <div><span>Total Items</span><strong>{items.length}</strong></div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.sectionTitle}>Supplier Information</h2>
        <div className={styles.infoGrid}>
          <div><span>Supplier Name</span><strong>{order.supplier}</strong></div>
          <div><span>Supplier ID</span><strong>{supplier.code}</strong></div>
          <div><span>Contact Person</span><strong>{supplier.contactPerson || 'Not provided'}</strong></div>
          <div><span>Contact Details</span><strong>{supplier.phone || supplier.email || 'Not provided'}</strong></div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.sectionTitle}>Order Items</h2>
        <DataTable caption="Order items" minWidth={560} pageSize={false}>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Quantity</th>
                <th scope="col">Unit Price</th>
                <th scope="col" className={tableStyles.num}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.productName}</td>
                  <td>{item.quantity}</td>
                  <td>{money(item.unitPrice)}</td>
                  <td className={tableStyles.num}>{money(item.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Total Amount</td>
                <td className={tableStyles.num}>{money(order.amount)}</td>
              </tr>
            </tfoot>
          </DataTable>
      </Card>

      {message && <p role="alert">{message}</p>}

      <div className={styles.actions}>
        {order.status === 'Draft' && canUpdate && (
          <Button disabled={busy} onClick={() => run('submit')}>Send for Approval</Button>
        )}
        {order.status === 'Pending' && canApprove && (
          <Button disabled={busy} onClick={() => run('approve')}>Approve Order</Button>
        )}
        {open && canApprove && (
          <>
            <input
              aria-label="Reason for cancelling"
              placeholder="Reason for cancelling"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <Button variant="secondary" disabled={busy || !reason.trim()} onClick={() => run('cancel')}>
              Cancel Order
            </Button>
          </>
        )}
        <Link href="/procurement/suppliers-purchase-orders" className={styles.backLink}>
          <Button variant="secondary">Back to Purchase Orders</Button>
        </Link>
        <Button onClick={() => window.print()}>Print Purchase Order</Button>
      </div>
    </main>
  );
}