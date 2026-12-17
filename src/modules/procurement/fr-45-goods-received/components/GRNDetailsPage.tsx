'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import styles from './GRNDetailsPage.module.css';

type GRNRecord = {
  id: string;
  po: string;
  supplier: string;
  date: string;
  quantity: number;
  status: string;
  reference: string;
  notes: string;
  items: {
    name: string;
    ordered: number;
    received: number;
    unit: string;
  }[];
};

const grnRecords: GRNRecord[] = [
  {
    id: 'GRN-2026-001',
    po: 'PO-2026-001',
    supplier: 'Lanka Timber Suppliers',
    date: '2026-11-25',
    quantity: 150,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-002',
    po: 'PO-2026-002',
    supplier: 'Green Wood Industries',
    date: '2026-11-24',
    quantity: 200,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-003',
    po: 'PO-2026-003',
    supplier: 'Forest Products Lanka',
    date: '2026-11-23',
    quantity: 75,
    status: 'Pending',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-004',
    po: 'PO-2026-004',
    supplier: 'National Timber Mart',
    date: '2026-11-22',
    quantity: 120,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-005',
    po: 'PO-2026-005',
    supplier: 'Prime Packaging Solutions',
    date: '2026-11-21',
    quantity: 300,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-006',
    po: 'PO-2026-006',
    supplier: 'Ceylon Forest Resources',
    date: '2026-11-20',
    quantity: 90,
    status: 'Pending',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-007',
    po: 'PO-2026-007',
    supplier: 'Lanka Timber Suppliers',
    date: '2026-11-19',
    quantity: 180,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
  {
    id: 'GRN-2026-008',
    po: 'PO-2026-008',
    supplier: 'ABC Hardware',
    date: '2026-11-18',
    quantity: 50,
    status: 'Received',
    reference: 'Not available',
    notes: 'No additional notes available.',
    items: [],
  },
];

export function GRNDetailsPage() {
  const params = useParams<{ grnId: string }>();
  const grn = grnRecords.find((record) => record.id === params.grnId);

  if (!grn) {
    return (
      <div className={styles.page}>
        <PageHeader title="GRN Details" description="Goods received note information" />
        <Card>
          <div className={styles.notFound}>
            <h2>GRN not found</h2>
            <p>The requested goods received note could not be found.</p>
            <Link href="/procurement/goods-received">
              <Button variant="secondary">Back to GRN List</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Goods Received Note Details"
        description={`Complete information for ${grn.id}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received">
          <Button variant="secondary">Back to GRN List</Button>
        </Link>
      </div>

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>GOODS RECEIVED NOTE</span>
            <h2>{grn.id}</h2>
          </div>
          <span
            className={`${styles.status} ${
              grn.status === 'Received' ? styles.received : styles.pending
            }`}
          >
            {grn.status}
          </span>
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span>Purchase Order</span>
            <strong>{grn.po}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Supplier</span>
            <strong>{grn.supplier}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Received Date</span>
            <strong>{grn.date}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Total Quantity</span>
            <strong>{grn.quantity}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Delivery Reference</span>
            <strong>{grn.reference}</strong>
          </div>
        </div>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <h2>Received Items</h2>
            <p>Items included in this goods received note</p>
          </div>
        </div>

        <DataTable caption="Received items" minWidth={560} pageSize={false}>
            <thead>
              <tr>
                <th scope="col">Item Description</th>
                <th scope="col">Ordered Quantity</th>
                <th scope="col">Received Quantity</th>
                <th scope="col">Unit</th>
              </tr>
            </thead>
            <tbody>
              {grn.items.length > 0 ? (
                grn.items.map((item) => (
                  <tr key={item.name}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.ordered}</td>
                    <td>{item.received}</td>
                    <td>{item.unit}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4}>
                    Item-level details are not available in the current sample data.
                  </td>
                </tr>
              )}
            </tbody>
          </DataTable>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <h2>Additional Notes</h2>
        </div>
        <p className={styles.notes}>{grn.notes}</p>
      </Card>
    </div>
  );
}
