'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/shared/lib/api-client';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './PurchaseOrderDetailsPage.module.css';

interface PurchaseOrder {
  id: number;
  poNo: string;
  supplierId: number;
  orderDate: string | null;
  expectedDate: string | null;
  totalLkr: number | string;
  status: string;
  approvedBy: number | null;
  approvedAt: string | null;
  version: number;
  createdAt: string | null;
  createdBy: number | null;
  updatedAt: string | null;
  updatedBy: number | null;
}

interface PurchaseOrderLine {
  id: number;
  poId: number;
  description: string | null;
  stockItemId: number | null;
  quantity: number | string;
  unit: string | null;
  unitPrice: number | string;
  receivedQty: number | string;
  version: number;
}

interface Supplier {
  id: number;
  supplierCode: string;
  name: string | null;
  category: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  taxNo: string | null;
  paymentTermsDays: number | null;
  status: string;
}

const money = (value: number | string) =>
  `Rs. ${Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value: string | null) => {
  if (!value) return 'Not available';

  const parsed = new Date(
    value.length === 10 ? `${value}T00:00:00` : value,
  );

  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const statusTone = (status: string): 'warn' | 'ok' | 'neutral' | 'crit' => {
  const value = status.toUpperCase();

  if (value.includes('PENDING') || value.includes('DRAFT')) return 'warn';
  if (value.includes('APPROVED') || value.includes('COMPLETED')) return 'ok';
  if (value.includes('CANCEL') || value.includes('REJECT') || value.includes('BLOCK')) return 'crit';

  return 'neutral';
};

export function PurchaseOrderDetailsPage() {
  const params = useParams<{ poId: string }>();
  const poId = Number(params.poId);

  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [lines, setLines] = useState<PurchaseOrderLine[]>([]);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadPurchaseOrder() {
      if (!Number.isSafeInteger(poId) || poId <= 0) {
        setError('Invalid purchase order ID.');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError('');

        const purchaseOrder = await api.get<PurchaseOrder>(
          `/procurement/purchase-orders/${poId}`,
        );

        const [purchaseOrderLines, supplierDetails] = await Promise.all([
          api.get<PurchaseOrderLine[]>(
            `/procurement/purchase-orders/${poId}/lines`,
          ),
          api.get<Supplier>(
            `/procurement/suppliers/${purchaseOrder.supplierId}`,
          ),
        ]);

        if (!active) return;

        setOrder(purchaseOrder);
        setLines(purchaseOrderLines);
        setSupplier(supplierDetails);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load purchase order details.',
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadPurchaseOrder();

    return () => {
      active = false;
    };
  }, [poId]);

  if (isLoading) {
    return (
      <main className={styles.page}>
        <Card>
          <p>Loading purchase order details...</p>
        </Card>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className={styles.page}>
        <Card>
          <h2>Unable to Load Purchase Order</h2>
          <p>{error || 'The requested purchase order could not be found.'}</p>
          <Link href="/procurement/suppliers-purchase-orders">
            Back to Purchase Orders
          </Link>
        </Card>
      </main>
    );
  }

  const totalItems = lines.reduce(
    (total, line) => total + Number(line.quantity || 0),
    0,
  );

  return (
    <main className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          {
            label: 'Purchase Orders',
            href: '/procurement/suppliers-purchase-orders',
          },
          { label: order.poNo },
        ]}
        title="Purchase Order Details"
        description="View the purchase order information retrieved from the backend."
        actions={
          <Badge tone={statusTone(order.status)}>{order.status}</Badge>
        }
      />

      <Card className={styles.card}>
        <div className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>PURCHASE ORDER NUMBER</span>
            <h2>{order.poNo}</h2>
          </div>
          <Badge tone={statusTone(order.status)}>{order.status}</Badge>
        </div>

        <div className={styles.infoGrid}>
          <div>
            <span>Database ID</span>
            <strong>{order.id}</strong>
          </div>
          <div>
            <span>Order Date</span>
            <strong>{formatDate(order.orderDate)}</strong>
          </div>
          <div>
            <span>Expected Delivery Date</span>
            <strong>{formatDate(order.expectedDate)}</strong>
          </div>
          <div>
            <span>Total Quantity</span>
            <strong>{totalItems}</strong>
          </div>
          <div>
            <span>Number of Order Lines</span>
            <strong>{lines.length}</strong>
          </div>
          <div>
            <span>Total Amount</span>
            <strong>{money(order.totalLkr)}</strong>
          </div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.sectionTitle}>Supplier Information</h2>

        <div className={styles.infoGrid}>
          <div>
            <span>Supplier Name</span>
            <strong>{supplier?.name || 'Not available'}</strong>
          </div>
          <div>
            <span>Supplier Code</span>
            <strong>{supplier?.supplierCode || 'Not available'}</strong>
          </div>
          <div>
            <span>Supplier ID</span>
            <strong>{order.supplierId}</strong>
          </div>
          <div>
            <span>Contact Person</span>
            <strong>{supplier?.contactName || 'Not available'}</strong>
          </div>
          <div>
            <span>Phone</span>
            <strong>{supplier?.phone || 'Not available'}</strong>
          </div>
          <div>
            <span>Email</span>
            <strong>{supplier?.email || 'Not available'}</strong>
          </div>
          <div>
            <span>Address</span>
            <strong>{supplier?.address || 'Not available'}</strong>
          </div>
          <div>
            <span>Supplier Status</span>
            <strong>{supplier?.status || 'Not available'}</strong>
          </div>
        </div>
      </Card>

      <Card className={styles.card}>
        <h2 className={styles.sectionTitle}>Order Items</h2>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Item Description</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Unit Price</th>
                <th>Received Qty</th>
                <th className={styles.amount}>Amount</th>
              </tr>
            </thead>

            <tbody>
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={6}>No order items found.</td>
                </tr>
              ) : (
                lines.map((line) => {
                  const amount =
                    Number(line.quantity || 0) *
                    Number(line.unitPrice || 0);

                  return (
                    <tr key={line.id}>
                      <td>
                        {line.description || `Stock Item #${line.stockItemId ?? 'N/A'}`}
                      </td>
                      <td>{Number(line.quantity || 0)}</td>
                      <td>{line.unit || '-'}</td>
                      <td>{money(line.unitPrice)}</td>
                      <td>{Number(line.receivedQty || 0)}</td>
                      <td className={styles.amount}>{money(amount)}</td>
                    </tr>
                  );
                })
              )}
            </tbody>

            <tfoot>
              <tr>
                <td colSpan={5}>Total Amount</td>
                <td className={styles.amount}>{money(order.totalLkr)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <div className={styles.actions}>
        <Link
          href="/procurement/suppliers-purchase-orders"
          className={styles.backLink}
        >
          <Button variant="secondary">Back to Purchase Orders</Button>
        </Link>

        <Button onClick={() => window.print()}>
          Print Purchase Order
        </Button>
      </div>
    </main>
  );
}
