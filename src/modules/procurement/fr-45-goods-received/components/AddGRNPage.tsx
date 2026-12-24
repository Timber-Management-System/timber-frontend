'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { api } from '@/shared/lib/api-client';
import styles from './AddGRNPage.module.css';

type PurchaseOrder = {
  id: number;
  poNo?: string;
  supplierId: number;
  status: string;
};

type Supplier = {
  id: number;
  name?: string;
  supplierName?: string;
  supplierCode?: string;
};

type PurchaseOrderLine = {
  id: number;
  description: string;
  quantity: number;
  unit: string;
};

type GRNResponse = {
  id: number;
  grnNo?: string;
};

type GRNLineInput = {
  poLineId: string;
  qtyReceived: string;
  qtyRejected: string;
  rejectReason: string;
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

export function AddGRNPage() {
  const router = useRouter();

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [poLines, setPoLines] = useState<PurchaseOrderLine[]>([]);
  const [poId, setPoId] = useState('');
  const [receivedDate, setReceivedDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [receivedBy, setReceivedBy] = useState('');
  const [notes, setNotes] = useState('');
  const [line, setLine] = useState<GRNLineInput>({
    poLineId: '',
    qtyReceived: '',
    qtyRejected: '0',
    rejectReason: '',
  });
  const [loading, setLoading] = useState(true);
  const [loadingLines, setLoadingLines] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdGrnId, setCreatedGrnId] = useState<number | null>(null);

  const selectedPO = purchaseOrders.find(
    (order) => String(order.id) === poId,
  );

  const selectedSupplier = suppliers.find(
    (supplier) => supplier.id === selectedPO?.supplierId,
  );

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [poResponse, supplierResponse] = await Promise.all([
        api.get('/procurement/purchase-orders', {
          query: { page: 1, pageSize: 100 },
        }),
        api.get('/procurement/suppliers', {
          query: { page: 1, pageSize: 100 },
        }),
      ]);

      setPurchaseOrders(
        (getItems(poResponse) as PurchaseOrder[]).filter(
          (order) => order.status === 'APPROVED',
        ),
      );
      setSuppliers(getItems(supplierResponse) as Supplier[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load purchase orders.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  async function handlePOChange(value: string) {
    setPoId(value);
    setPoLines([]);
    setLine({
      poLineId: '',
      qtyReceived: '',
      qtyRejected: '0',
      rejectReason: '',
    });
    setError('');

    if (!value) return;

    try {
      setLoadingLines(true);
      const response = await api.get(
        `/procurement/purchase-orders/${value}/lines`,
      );
      setPoLines(getItems(response) as PurchaseOrderLine[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load PO items.',
      );
    } finally {
      setLoadingLines(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!selectedPO || !selectedSupplier) {
      setError('Please select a valid approved Purchase Order.');
      return;
    }

    if (!receivedDate) {
      setError('Please enter the received date.');
      return;
    }

    if (!line.poLineId || !line.qtyReceived) {
      setError('Please select an item and enter the received quantity.');
      return;
    }

    const received = Number(line.qtyReceived);
    const rejected = Number(line.qtyRejected || 0);

    if (
      !Number.isFinite(received) ||
      !Number.isFinite(rejected) ||
      received < 0 ||
      rejected < 0 ||
      received + rejected <= 0
    ) {
      setError('Received and rejected quantities must be valid and their total must be greater than zero.');
      return;
    }

    if (rejected > 0 && !line.rejectReason.trim()) {
      setError('Please provide a reason for the rejected quantity.');
      return;
    }

    if (createdGrnId !== null) {
      setError('This GRN has already been created. Open its details to continue.');
      return;
    }

    setSubmitting(true);

    try {
      const created = await api.post<GRNResponse>(
        '/procurement/goods-received',
        {
          poId: selectedPO.id,
          supplierId: selectedPO.supplierId,
          receivedOn: receivedDate,
          receivedBy: receivedBy.trim() || null,
          notes: notes.trim() || null,
        },
        {
          headers: {
            'Idempotency-Key': crypto.randomUUID(),
          },
        },
      );

      if (!created?.id) {
        throw new Error(
          'The GRN was submitted, but the server did not return its ID. Check the GRN list before trying again.',
        );
      }

      setCreatedGrnId(created.id);

      try {
        await api.post(
          `/procurement/goods-received/${created.id}/lines`,
          {
            poLineId: Number(line.poLineId),
            qtyReceived: received,
            qtyRejected: rejected,
            rejectReason: rejected > 0 ? line.rejectReason.trim() : null,
            locationId: null,
          },
        );

        router.push(`/procurement/goods-received/${created.id}`);
        router.refresh();
      } catch (lineError) {
        setError(
          `GRN ${created.grnNo || created.id} was created as a draft, but its item could not be saved. Open the GRN details and check it. ${
            lineError instanceof Error ? lineError.message : ''
          }`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to create GRN.',
      );
    } finally {
      setSubmitting(false);
    }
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
        description="Record goods received against an approved supplier purchase order."
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card title="Purchase Order Information" subtitle="Select an approved purchase order for this delivery.">
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Purchase Order Number *</span>
              <select
                required
                value={poId}
                disabled={loading || submitting}
                onChange={(event) => void handlePOChange(event.target.value)}
              >
                <option value="">
                  {loading ? 'Loading purchase orders...' : 'Select approved purchase order'}
                </option>
                {purchaseOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.poNo || `PO #${order.id}`}
                  </option>
                ))}
              </select>
              {!loading && purchaseOrders.length === 0 && (
                <small>No approved Purchase Orders available.</small>
              )}
            </label>

            <label className={styles.field}>
              <span>Supplier</span>
              <input
                readOnly
                value={
                  selectedSupplier
                    ? `${selectedSupplier.supplierCode || ''} ${selectedSupplier.name || selectedSupplier.supplierName || ''}`.trim()
                    : ''
                }
                placeholder="Select a purchase order first"
              />
            </label>

            <label className={styles.field}>
              <span>Received Date *</span>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(event) => setReceivedDate(event.target.value)}
                disabled={submitting}
              />
            </label>

            <label className={styles.field}>
              <span>Received By</span>
              <input
                value={receivedBy}
                onChange={(event) => setReceivedBy(event.target.value)}
                placeholder="Enter receiver name"
                disabled={submitting}
              />
            </label>
          </div>
        </Card>

        <Card title="Goods Received Details" subtitle="Select a purchase order item and record received or rejected quantities.">
          <div className={styles.grid}>
            <label className={styles.field}>
              <span>Purchase Order Item *</span>
              <select
                required
                value={line.poLineId}
                disabled={!poId || loadingLines || submitting}
                onChange={(event) =>
                  setLine((current) => ({ ...current, poLineId: event.target.value }))
                }
              >
                <option value="">
                  {loadingLines ? 'Loading items...' : 'Select item'}
                </option>
                {poLines.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.description} — Ordered: {item.quantity} {item.unit}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Received Quantity *</span>
              <input
                type="number"
                min="0"
                step="0.001"
                required
                value={line.qtyReceived}
                onChange={(event) =>
                  setLine((current) => ({ ...current, qtyReceived: event.target.value }))
                }
                placeholder="0"
                disabled={submitting}
              />
            </label>

            <label className={styles.field}>
              <span>Rejected Quantity</span>
              <input
                type="number"
                min="0"
                step="0.001"
                value={line.qtyRejected}
                onChange={(event) =>
                  setLine((current) => ({ ...current, qtyRejected: event.target.value }))
                }
                placeholder="0"
                disabled={submitting}
              />
            </label>

            <label className={styles.field}>
              <span>Rejection Reason</span>
              <input
                value={line.rejectReason}
                onChange={(event) =>
                  setLine((current) => ({ ...current, rejectReason: event.target.value }))
                }
                placeholder="Required if goods are rejected"
                disabled={submitting}
              />
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Notes</span>
              <textarea
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add any notes about this delivery..."
                disabled={submitting}
              />
            </label>
          </div>
        </Card>

        {error && (
          <div className={styles.message} role="alert">
            {error}
          </div>
        )}

        {createdGrnId !== null && (
          <div className={styles.message} role="status">
            <Link href={`/procurement/goods-received/${createdGrnId}`}>
              Open created GRN
            </Link>
          </div>
        )}

        <div className={styles.actions}>
          <Link href="/procurement/goods-received" className={styles.cancelLink}>
            Cancel
          </Link>
          <Button
            type="submit"
            disabled={loading || loadingLines || submitting || purchaseOrders.length === 0 || createdGrnId !== null}
          >
            {submitting ? 'Saving...' : 'Save GRN'}
          </Button>
        </div>
      </form>
    </div>
  );
}
