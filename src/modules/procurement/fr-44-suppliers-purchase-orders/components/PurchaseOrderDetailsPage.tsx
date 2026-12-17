'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './PurchaseOrderDetailsPage.module.css';

const orders = [
  { id: 'PO-2026-001', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-25', expectedDate: '2026-12-05', amount: 185000, status: 'Pending', count: 3 },
  { id: 'PO-2026-002', supplier: 'Greenwood Trading', orderDate: '2026-11-24', expectedDate: '2026-12-02', amount: 245000, status: 'Approved', count: 4 },
  { id: 'PO-2026-003', supplier: 'Ceylon Wood Products', orderDate: '2026-11-22', expectedDate: '2026-11-28', amount: 97500, status: 'Completed', count: 2 },
  { id: 'PO-2026-004', supplier: 'National Timber Mart', orderDate: '2026-11-20', expectedDate: '2026-12-01', amount: 320000, status: 'Pending', count: 5 },
  { id: 'PO-2026-005', supplier: 'Forest Edge Supplies', orderDate: '2026-11-18', expectedDate: '2026-11-27', amount: 142500, status: 'Completed', count: 3 },
  { id: 'PO-2026-006', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-16', expectedDate: '2026-11-30', amount: 210000, status: 'Approved', count: 4 },
  { id: 'PO-2026-007', supplier: 'Woodline Enterprises', orderDate: '2026-11-14', expectedDate: '2026-11-25', amount: 86500, status: 'Cancelled', count: 2 },
  { id: 'PO-2026-008', supplier: 'Ceylon Wood Products', orderDate: '2026-11-12', expectedDate: '2026-11-22', amount: 178000, status: 'Completed', count: 3 },
];

const money = (value: number) => `Rs. ${value.toLocaleString('en-LK')}`;
const date = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

const tone = (status: string): 'warn' | 'ok' | 'neutral' | 'crit' => {
  if (status === 'Pending') return 'warn';
  if (status === 'Completed') return 'ok';
  if (status === 'Cancelled') return 'crit';
  return 'neutral';
};

export function PurchaseOrderDetailsPage() {
  const params = useParams<{ poId: string }>();
  const order = orders.find((item) => item.id === params.poId);

  if (!order) {
    return (
      <main className={styles.page}>
        <Card>
          <h2>Purchase Order Not Found</h2>
          <p>The requested purchase order could not be found.</p>
          <Link href="/procurement/suppliers-purchase-orders">Back to Purchase Orders</Link>
        </Card>
      </main>
    );
  }

  const itemAmount = Math.floor(order.amount / order.count);
  const items = Array.from({ length: order.count }, (_, index) => ({
    name: `Timber / Material Item ${index + 1}`,
    quantity: 1,
    unitPrice: itemAmount,
  }));

  return (
    <main className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Purchase Orders', href: '/procurement/suppliers-purchase-orders' },
          { label: order.id },
        ]}
        title="Purchase Order Details"
        description="View the complete information for this purchase order."
        actions={<Badge tone={tone(order.status)}>{order.status}</Badge>}
      />

      <Card className={styles.card}>
        <div className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>PURCHASE ORDER NUMBER</span>
            <h2>{order.id}</h2>
          </div>
          <Badge tone={tone(order.status)}>{order.status}</Badge>
        </div>

        <div className={styles.infoGrid}>
          <div><span>Order Date</span><strong>{date(order.orderDate)}</strong></div>
          <div><span>Expected Delivery Date</span><strong>{date(order.expectedDate)}</strong></div>
          <div><span>Supplier</span><strong>{order.supplier}</strong></div>
          <div><span>Total Items</span><strong>{order.count}</strong></div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.sectionTitle}>Supplier Information</h2>
        <div className={styles.infoGrid}>
          <div><span>Supplier Name</span><strong>{order.supplier}</strong></div>
          <div><span>Supplier ID</span><strong>Not available</strong></div>
          <div><span>Contact Person</span><strong>Not available</strong></div>
          <div><span>Contact Details</span><strong>Not available</strong></div>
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
                <tr key={item.name}>
                  <td>{item.name}</td>
                  <td>{item.quantity}</td>
                  <td>{money(item.unitPrice)}</td>
                  <td className={tableStyles.num}>{money(item.unitPrice)}</td>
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

      <div className={styles.actions}>
        <Link href="/procurement/suppliers-purchase-orders" className={styles.backLink}>
          <Button variant="secondary">Back to Purchase Orders</Button>
        </Link>
        <Button onClick={() => window.print()}>Print Purchase Order</Button>
      </div>
    </main>
  );
}