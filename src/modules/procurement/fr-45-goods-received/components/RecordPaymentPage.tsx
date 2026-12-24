'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { api } from '@/shared/lib/api-client';
import styles from './RecordPaymentPage.module.css';

interface Supplier {
  id: number | string;
  name: string;
  status?: string;
}

interface PurchaseOrder {
  id: number | string;
  poNo: string;
  supplierId: number | string;
  status?: string;
}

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

function getLocalDate(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function RecordPaymentPage() {
  const router = useRouter();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [supplier, setSupplier] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [paymentDate, setPaymentDate] = useState(getLocalDate());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [status, setStatus] = useState('PAID');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadOptions() {
      setIsLoading(true);
      setMessage('');

      try {
        const [supplierResponse, poResponse] = await Promise.all([
          api.get('/procurement/suppliers?page=1&pageSize=100'),
          api.get('/procurement/purchase-orders?page=1&pageSize=100'),
        ]);

        if (!active) return;

        setSuppliers(getItems(supplierResponse));
        setPurchaseOrders(getItems(poResponse));
      } catch (error) {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : 'Unable to load suppliers and purchase orders.',
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadOptions();

    return () => {
      active = false;
    };
  }, []);

  const filteredPurchaseOrders = useMemo(
    () =>
      purchaseOrders.filter(
        (po) => String(po.supplierId) === String(supplier),
      ),
    [purchaseOrders, supplier],
  );

  function handleSupplierChange(value: string) {
    setSupplier(value);
    setPoNumber('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (!supplier) {
      setMessage('Please select a supplier.');
      return;
    }

    if (!paymentDate || Number(amount) < 0.01 || !Number.isFinite(Number(amount))) {
      setMessage('Please enter a valid payment date and amount.');
      return;
    }

    setIsSaving(true);

    try {
      const response = await api.post('/procurement/supplier-payments', {
        supplierId: Number(supplier),
        poId: poNumber ? Number(poNumber) : null,
        paymentDate,
        amountLkr: Number(amount),
        paymentMethod: method,
        status,
        transactionReference: reference.trim() || null,
        notes: notes.trim() || null,
      });

      const created = unwrap(response);
      const paymentId = created?.id ?? created?.payment?.id;

      if (paymentId === undefined || paymentId === null) {
        setMessage('Payment was submitted, but the response did not include its ID. Please check the payment list before retrying.');
        return;
      }

      router.push(`/procurement/goods-received/payments/${paymentId}`);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Failed to save supplier payment. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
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
                disabled={isLoading || isSaving}
                onChange={(event) => handleSupplierChange(event.target.value)}
              >
                <option value="">
                  {isLoading ? 'Loading suppliers...' : 'Select supplier'}
                </option>
                {suppliers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Related Purchase Order</span>
              <select
                value={poNumber}
                disabled={!supplier || isSaving}
                onChange={(event) => setPoNumber(event.target.value)}
              >
                <option value="">No purchase order</option>
                {filteredPurchaseOrders.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.poNo}
                  </option>
                ))}
              </select>
            </label>

            <label className={styles.field}>
              <span>Payment Date *</span>
              <input
                type="date"
                required
                max={getLocalDate()}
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
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
                <option value="ONLINE_TRANSFER">Online Transfer</option>
              </select>
            </label>

            <label className={styles.field}>
              <span>Payment Status *</span>
              <select
                required
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
              </select>
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Transaction Reference</span>
              <input
                maxLength={150}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Enter cheque number or bank transaction reference"
              />
            </label>

            <label className={`${styles.field} ${styles.fullWidth}`}>
              <span>Notes</span>
              <textarea
                rows={4}
                maxLength={4000}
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
          <Button type="submit" disabled={isLoading || isSaving}>
            {isSaving ? 'Saving...' : 'Save Payment'}
          </Button>
        </div>
      </form>
    </div>
  );
}
