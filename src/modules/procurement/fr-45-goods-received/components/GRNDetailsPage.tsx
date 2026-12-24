'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { DataTable } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { getGrn, postGrn } from '../api/goods-received.api';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import styles from './GRNDetailsPage.module.css';

export function GRNDetailsPage() {
  const { grnId } = useParams<{ grnId: string }>();
  const { data: grn, error, loading, reload } = useRecord(() => getGrn(grnId), grnId);
  const canPost = usePermission('procurement', 'U');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!grn) {
    return (
      <div className={styles.page}>
        <PageHeader title="GRN Details" description="Goods received note information" />
        <Card>
          <div className={styles.notFound}>
            <h2>{loading ? 'Loading…' : 'GRN not found'}</h2>
            <p>{error}</p>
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
        description={`Complete information for ${grn.number}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received">
          <Button variant="secondary">Back to GRN List</Button>
        </Link>
        {grn.status === 'Pending' && canPost && (
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setMessage('');
              postGrn(grn)
                .then(reload, (failure: unknown) => setMessage(errorText(failure)))
                .finally(() => setBusy(false));
            }}
          >
            Post to Stock
          </Button>
        )}
      </div>
      {message && <p role="alert">{message}</p>}

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>GOODS RECEIVED NOTE</span>
            <h2>{grn.number}</h2>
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
            <strong>{grn.poNumber}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Supplier</span>
            <strong>{grn.supplier}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Received Date</span>
            <strong>{grn.receivedDate}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Total Quantity</span>
            <strong>{grn.quantity}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Delivery Reference</span>
            <strong>{grn.reference || 'Not provided'}</strong>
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
                <th scope="col">Rejected Quantity</th>
                <th scope="col">Unit</th>
              </tr>
            </thead>
            <tbody>
              {grn.items.length > 0 ? (
                grn.items.map((item, index) => (
                  <tr key={index}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.ordered}</td>
                    <td>{item.received}</td>
                    <td>{item.rejected}</td>
                    <td>{item.unit}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5}>
                    This note has no items.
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
        <p className={styles.notes}>{grn.notes || 'No notes.'}</p>
      </Card>
    </div>
  );
}
