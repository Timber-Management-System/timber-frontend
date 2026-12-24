'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/shared/lib/api-client';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './CreatePurchaseOrderPage.module.css';

interface Supplier {
  id: number;
  supplierCode: string;
  name: string | null;
  status: string;
}

interface SupplierPageResponse {
  items: Supplier[];
}

interface OrderItem {
  id: number;
  productName: string;
  quantity: string;
  unit: string;
  unitPrice: string;
}

interface PurchaseOrderResponse {
  id: number;
  poNo?: string;
}

export function CreatePurchaseOrderPage() {
  const router = useRouter();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [items, setItems] = useState<OrderItem[]>([
    {
      id: 1,
      productName: '',
      quantity: '',
      unit: 'pcs',
      unitPrice: '',
    },
  ]);

  const [loadingSuppliers, setLoadingSuppliers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrderId, setCreatedOrderId] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    async function loadSuppliers() {
      try {
        setLoadingSuppliers(true);

        const response = await api.get<SupplierPageResponse>(
          '/procurement/suppliers',
          {
            query: {
              page: 1,
              pageSize: 100,
            },
          },
        );

        if (active) {
          setSuppliers(
            (response.items || []).filter(
              (supplier) => supplier.status === 'APPROVED',
            ),
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load approved suppliers.',
          );
        }
      } finally {
        if (active) {
          setLoadingSuppliers(false);
        }
      }
    }

    void loadSuppliers();

    return () => {
      active = false;
    };
  }, []);

  const totalAmount = useMemo(
    () =>
      items.reduce((total, item) => {
        return (
          total +
          (Number(item.quantity) || 0) *
            (Number(item.unitPrice) || 0)
        );
      }, 0),
    [items],
  );

  function updateItem(
    id: number,
    field: keyof OrderItem,
    value: string,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
    setError('');
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        id: Math.max(0, ...current.map((item) => item.id)) + 1,
        productName: '',
        quantity: '',
        unit: 'pcs',
        unitPrice: '',
      },
    ]);
    setError('');
  }

  function removeItem(id: number) {
    setItems((current) => current.filter((item) => item.id !== id));
    setError('');
  }

  function formatCurrency(amount: number) {
    return `Rs. ${amount.toLocaleString('en-LK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!supplierId || !orderDate) {
      setError('Please select a supplier and enter the order date.');
      return;
    }

    if (expectedDate && expectedDate < orderDate) {
      setError(
        'Expected delivery date cannot be earlier than the order date.',
      );
      return;
    }

    if (
      items.length === 0 ||
      items.some(
        (item) =>
          !item.productName.trim() ||
          !item.quantity ||
          Number(item.quantity) <= 0 ||
          !item.unit.trim() ||
          !item.unitPrice ||
          Number(item.unitPrice) <= 0,
      )
    ) {
      setError(
        'Please complete every order item with a valid description, quantity, unit and unit price.',
      );
      return;
    }

    if (createdOrderId !== null) {
      setError(
        'This Purchase Order has already been created. Open its details to continue.',
      );
      return;
    }

    setSubmitting(true);

    try {
      const createdOrder = await api.post<PurchaseOrderResponse>(
        '/procurement/purchase-orders',
        {
          supplierId: Number(supplierId),
          orderDate,
          expectedDate: expectedDate || null,
          totalLkr: totalAmount,
        },
        {
          headers: {
            'Idempotency-Key': crypto.randomUUID(),
          },
        },
      );

      if (!createdOrder?.id) {
        throw new Error(
          'The Purchase Order was submitted, but the server did not return its ID. Please check the Purchase Orders list before trying again.',
        );
      }

      setCreatedOrderId(createdOrder.id);

      try {
        for (const item of items) {
          await api.post(
            `/procurement/purchase-orders/${createdOrder.id}/lines`,
            {
              description: item.productName.trim(),
              stockItemId: null,
              quantity: Number(item.quantity),
              unit: item.unit.trim(),
              unitPrice: Number(item.unitPrice),
            },
          );
        }

        router.push(
          `/procurement/suppliers-purchase-orders/${createdOrder.id}`,
        );
        router.refresh();
      } catch (lineError) {
        setError(
          `Purchase Order ${createdOrder.poNo || createdOrder.id} was created, but an item could not be saved. Open the order details and check its items. ${
            lineError instanceof Error ? lineError.message : ''
          }`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create the Purchase Order.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Create Purchase Order"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          {
            label: 'Purchase Orders',
            href: '/procurement/suppliers-purchase-orders',
          },
          { label: 'Create Purchase Order' },
        ]}
        description="Create a purchase order and add the items required from your supplier."
        actions={
          <Link
            href="/procurement/suppliers-purchase-orders"
            className={styles.backLink}
          >
            <Icon name="arrowLeft" size={16} />
            Back to List
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className={styles.form}>
        <Card className={styles.sectionCard}>
          <div className={styles.sectionHeading}>
            <div className={styles.sectionIcon}>
              <Icon name="clipboard" size={19} />
            </div>
            <div>
              <h2>Order Information</h2>
              <p>Enter the supplier and purchase order details.</p>
            </div>
          </div>

          <div className={styles.formGrid}>
            <label className={styles.field}>
              <span>
                Supplier <span className={styles.required}>*</span>
              </span>
              <select
                value={supplierId}
                onChange={(event) => {
                  setSupplierId(event.target.value);
                  setError('');
                }}
                required
                disabled={loadingSuppliers || submitting}
              >
                <option value="">
                  {loadingSuppliers
                    ? 'Loading suppliers...'
                    : 'Select Approved Supplier'}
                </option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.supplierCode} - {supplier.name || 'Unnamed Supplier'}
                  </option>
                ))}
              </select>
              {!loadingSuppliers && suppliers.length === 0 && (
                <small>
                  No approved suppliers available. Approve a supplier before
                  creating a Purchase Order.
                </small>
              )}
            </label>

            <label className={styles.field}>
              <span>PO Number</span>
              <input
                value="Generated by server"
                readOnly
                className={styles.readOnly}
              />
              <small>The backend manages the Purchase Order number.</small>
            </label>

            <label className={styles.field}>
              <span>
                Order Date <span className={styles.required}>*</span>
              </span>
              <input
                type="date"
                value={orderDate}
                onChange={(event) => {
                  setOrderDate(event.target.value);
                  setError('');
                }}
                required
                disabled={submitting}
              />
            </label>

            <label className={styles.field}>
              <span>Expected Delivery Date</span>
              <input
                type="date"
                value={expectedDate}
                min={orderDate || undefined}
                onChange={(event) => {
                  setExpectedDate(event.target.value);
                  setError('');
                }}
                disabled={submitting}
              />
            </label>
          </div>
        </Card>

        <Card className={styles.itemsCard} flush>
          <div className={styles.itemsHeader}>
            <div className={styles.sectionHeading}>
              <div className={styles.sectionIcon}>
                <Icon name="box" size={19} />
              </div>
              <div>
                <h2>Order Items</h2>
                <p>
                  Add the products or timber required in this purchase order.
                </p>
              </div>
            </div>
            <Badge tone="neutral">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </Badge>
          </div>

          <div className={styles.itemsTableWrap}>
            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th>Product / Timber</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Unit Price (Rs.)</th>
                  <th>Amount (Rs.)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const amount =
                    (Number(item.quantity) || 0) *
                    (Number(item.unitPrice) || 0);

                  return (
                    <tr key={item.id}>
                      <td>
                        <input
                          value={item.productName}
                          onChange={(event) =>
                            updateItem(
                              item.id,
                              'productName',
                              event.target.value,
                            )
                          }
                          placeholder="Enter product or timber name"
                          aria-label="Product or timber name"
                          required
                          disabled={submitting}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(
                              item.id,
                              'quantity',
                              event.target.value,
                            )
                          }
                          placeholder="0"
                          aria-label="Quantity"
                          required
                          disabled={submitting}
                        />
                      </td>
                      <td>
                        <input
                          value={item.unit}
                          onChange={(event) =>
                            updateItem(item.id, 'unit', event.target.value)
                          }
                          placeholder="e.g. pcs, m3"
                          aria-label="Unit"
                          required
                          disabled={submitting}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(event) =>
                            updateItem(
                              item.id,
                              'unitPrice',
                              event.target.value,
                            )
                          }
                          placeholder="0.00"
                          aria-label="Unit price"
                          required
                          disabled={submitting}
                        />
                      </td>
                      <td className={styles.amountCell}>
                        {formatCurrency(amount)}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={styles.removeButton}
                          onClick={() => removeItem(item.id)}
                          disabled={items.length === 1 || submitting}
                          aria-label="Remove item"
                          title="Remove item"
                        >
                          <Icon name="close" size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={styles.addItemRow}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Icon name="plus" size={15} />}
              onClick={addItem}
              disabled={submitting}
            >
              Add Item
            </Button>
          </div>

          <div className={styles.totalArea}>
            <span>Total Amount</span>
            <strong>{formatCurrency(totalAmount)}</strong>
          </div>
        </Card>

        {error && (
          <div className={styles.message} role="alert">
            <Icon name="info" size={17} />
            {error}
          </div>
        )}

        {createdOrderId !== null && (
          <div className={styles.message} role="status">
            <Link
              href={`/procurement/suppliers-purchase-orders/${createdOrderId}`}
            >
              Open created Purchase Order
            </Link>
          </div>
        )}

        <div className={styles.formFooter}>
          <Link
            href="/procurement/suppliers-purchase-orders"
            className={styles.cancelLink}
          >
            Cancel
          </Link>
          <Button
            type="submit"
            leftIcon={<Icon name="check" size={16} />}
            disabled={
              submitting ||
              loadingSuppliers ||
              suppliers.length === 0 ||
              createdOrderId !== null
            }
          >
            {submitting ? 'Saving...' : 'Save Purchase Order'}
          </Button>
        </div>
      </form>
    </div>
  );
}
