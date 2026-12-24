'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { api } from '@/shared/lib/api-client';
import styles from './GRNDetailsPage.module.css';

type GRN = {
  id: number;
  grnNo: string;
  poId: number;
  supplierId: number;
  receivedOn: string;
  receivedBy?: string;
  status: string;
  notes?: string;
  version: number;
};

type GRNLine = {
  id: number;
  poLineId: number;
  qtyReceived: number;
  qtyRejected: number;
  rejectReason?: string;
};

type POLine = {
  id: number;
  description: string;
  quantity: number;
  unit: string;
};

type Supplier = {
  id: number;
  supplierName?: string;
  name?: string;
  supplierCode?: string;
};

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

export function GRNDetailsPage() {
  const params = useParams<{ grnId: string }>();
  const router = useRouter();

  const [grn, setGrn] = useState<GRN | null>(null);
  const [lines, setLines] = useState<GRNLine[]>([]);
  const [poLines, setPoLines] = useState<POLine[]>([]);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [poNumber, setPoNumber] = useState('—');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const grnResponse = await api.get(
        `/procurement/goods-received/${params.grnId}`
      );

      const record = unwrap(grnResponse) as GRN;

      if (!record?.id) {
        throw new Error('GRN record could not be found.');
      }

      setGrn(record);

      const [lineResponse, supplierResponse, poResponse] = await Promise.all([
        api.get(`/procurement/goods-received/${record.id}/lines`),
        api.get(`/procurement/suppliers/${record.supplierId}`),
        api.get(`/procurement/purchase-orders/${record.poId}`),
      ]);

      const receivedLines = getItems(lineResponse) as GRNLine[];
      const supplierData = unwrap(supplierResponse) as Supplier;
      const poData = unwrap(poResponse);

      setLines(receivedLines);
      setSupplier(supplierData);
      setPoNumber(poData?.poNumber ?? poData?.poNo ?? poData?.orderNumber ?? `PO #${record.poId}`);

      const poLineResponse = await api.get(
        `/procurement/purchase-orders/${record.poId}/lines`
      );

      setPoLines(getItems(poLineResponse) as POLine[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load GRN details.'
      );
    } finally {
      setLoading(false);
    }
  }, [params.grnId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const handlePost = async () => {
    if (!grn || posting) return;

    const confirmed = window.confirm(
      'Are you sure you want to post this Goods Received Note?'
    );

    if (!confirmed) return;

    try {
      setPosting(true);
      setError('');

      await api.post(
        `/procurement/goods-received/${grn.id}/post`,
        { version: grn.version }
      );

      await loadDetails();
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to post GRN.'
      );
    } finally {
      setPosting(false);
    }
  };

  const totalReceived = lines.reduce(
    (total, line) => total + Number(line.qtyReceived || 0),
    0
  );

  const getItemName = (line: GRNLine) => {
    const poLine = poLines.find((item) => item.id === line.poLineId);
    return poLine?.description ?? `PO Line #${line.poLineId}`;
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <PageHeader title="GRN Details" description="Loading goods received note..." />
        <Card>
          <p>Loading GRN information...</p>
        </Card>
      </div>
    );
  }

  if (!grn) {
    return (
      <div className={styles.page}>
        <PageHeader title="GRN Details" description="Goods received note information" />
        <Card>
          <div className={styles.notFound}>
            <h2>Unable to load GRN</h2>
            <p>{error || 'The requested goods received note could not be found.'}</p>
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
        description={`Complete information for ${grn.grnNo}`}
      />

      <div className={styles.actions}>
        <Link href="/procurement/goods-received">
          <Button variant="secondary">Back to GRN List</Button>
        </Link>

        {grn.status === 'DRAFT' && (
          <Button onClick={handlePost} disabled={posting || lines.length === 0}>
            {posting ? 'Posting...' : 'Post GRN'}
          </Button>
        )}
      </div>

      {error && (
        <Card>
          <p role="alert">{error}</p>
        </Card>
      )}

      <Card>
        <div className={styles.sectionHeader}>
          <div>
            <span className={styles.eyebrow}>GOODS RECEIVED NOTE</span>
            <h2>{grn.grnNo}</h2>
          </div>
          <span
            className={`${styles.status} ${
              grn.status === 'POSTED' ? styles.received : styles.pending
            }`}
          >
            {grn.status}
          </span>
        </div>

        <div className={styles.infoGrid}>
          <div className={styles.infoItem}>
            <span>Purchase Order</span>
            <strong>{poNumber}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Supplier</span>
            <strong>
              {supplier?.supplierName ?? supplier?.name ?? supplier?.supplierCode ?? `Supplier #${grn.supplierId}`}
            </strong>
          </div>
          <div className={styles.infoItem}>
            <span>Received Date</span>
            <strong>{grn.receivedOn}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Total Received Quantity</span>
            <strong>{totalReceived}</strong>
          </div>
          <div className={styles.infoItem}>
            <span>Received By</span>
            <strong>{grn.receivedBy || '—'}</strong>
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

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Item Description</th>
                <th>Ordered Quantity</th>
                <th>Received Quantity</th>
                <th>Rejected Quantity</th>
                <th>Unit</th>
              </tr>
            </thead>
            <tbody>
              {lines.length > 0 ? (
                lines.map((line) => {
                  const poLine = poLines.find(
                    (item) => item.id === line.poLineId
                  );

                  return (
                    <tr key={line.id}>
                      <td><strong>{getItemName(line)}</strong></td>
                      <td>{poLine?.quantity ?? '—'}</td>
                      <td>{line.qtyReceived}</td>
                      <td>{line.qtyRejected}</td>
                      <td>{poLine?.unit ?? '—'}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5}>No received items found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <div className={styles.sectionHeader}>
          <h2>Additional Notes</h2>
        </div>
        <p className={styles.notes}>
          {grn.notes || 'No additional notes available.'}
        </p>
      </Card>
    </div>
  );
}
