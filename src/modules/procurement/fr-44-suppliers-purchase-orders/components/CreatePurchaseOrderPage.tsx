'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { createOrder, listSuppliers } from '../api/procurement.api';
import { errorText, useRecord } from '@/shared/hooks/useRecord';
import { fetchStockItemOptions } from '@/modules/inventory/fr-32-stock-take-alerts/api/stockTake.api';
import styles from './CreatePurchaseOrderPage.module.css';

interface OrderItem {
  id: number;
  productName: string;
  quantity: string;
  unitPrice: string;
  stockItemId: string;
}

export function CreatePurchaseOrderPage() {
  const [supplier, setSupplier] = useState('');
  const [orderDate, setOrderDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [items, setItems] = useState<OrderItem[]>([
    { id: 1, productName: '', quantity: '', unitPrice: '', stockItemId: '' },
  ]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const { data: allSuppliers, error: loadError } = useRecord(listSuppliers);
  // Without inventory access the list stays empty and the order is simply not linked to stock.
  const { data: stockItems } = useRecord(fetchStockItemOptions);
  // A received quantity is added to the chosen stock line, so single logs and work in progress are left out.
  const receivableStock = (stockItems ?? []).filter((item) => item.itemType !== 'LOG' && item.itemType !== 'WIP');
  const suppliers = (allSuppliers ?? []).filter((item) => item.status === 'Active');

  const totalAmount = useMemo(
    () =>
      items.reduce((total, item) => {
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.unitPrice) || 0;
        return total + quantity * price;
      }, 0),
    [items],
  );

  function updateItem(id: number, field: keyof OrderItem, value: string) {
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
        unitPrice: '',
        stockItemId: '',
      },
    ]);
    setError('');
  }

  function removeItem(id: number) {
    setItems((current) => current.filter((item) => item.id !== id));
    setError('');
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supplier || !orderDate) {
      setError('Please select a supplier and enter the order date.');
      return;
    }

    if (expectedDate && expectedDate < orderDate) {
      setError('Expected delivery date cannot be earlier than the order date.');
      return;
    }

    if (
      items.length === 0 ||
      items.some((item) =>
        !item.productName.trim() ||
        !item.quantity ||
        Number(item.quantity) <= 0 ||
        !item.unitPrice ||
        Number(item.unitPrice) <= 0
      )
    ) {
      setError('Please complete every order item with a valid quantity and unit price.');
      return;
    }

    setSaving(true);
    createOrder({
      supplierId: supplier,
      orderDate,
      expectedDate,
      items: items.map((item) => ({
        productName: item.productName,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        stockItemId: item.stockItemId ? Number(item.stockItemId) : undefined,
      })),
    }).then(
      (id) => router.push(`/procurement/suppliers-purchase-orders/${id}`),
      (failure: unknown) => {
        setError(errorText(failure));
        setSaving(false);
      },
    );
  }

  function formatCurrency(amount: number) {
    return `Rs. ${amount.toLocaleString('en-LK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Create Purchase Order"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Purchase Orders', href: '/procurement/suppliers-purchase-orders' },
          { label: 'Create Purchase Order' },
        ]}
        description="Create a purchase order and add the items required from your supplier."
        actions={
          <Link href="/procurement/suppliers-purchase-orders" className={styles.backLink}>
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
              <span>Supplier <span className={styles.required}>*</span></span>
              <select
                value={supplier}
                onChange={(event) => {
                  setSupplier(event.target.value);
                  setError('');
                }}
                required
              >
                <option value="">Select Supplier</option>
                {suppliers.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
              <small>{loadError ?? 'Only approved suppliers are listed.'}</small>
            </label>

            <label className={styles.field}>
              <span>PO Number</span>
              <input value="" placeholder="Assigned when saved" readOnly className={styles.readOnly} />
              <small>Automatically generated</small>
            </label>

            <label className={styles.field}>
              <span>Order Date <span className={styles.required}>*</span></span>
              <input
                type="date"
                value={orderDate}
                onChange={(event) => {
                  setOrderDate(event.target.value);
                  setError('');
                }}
                required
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
                <p>Add the products or timber required in this purchase order.</p>
              </div>
            </div>
            <Badge tone="neutral">
              {items.length} {items.length === 1 ? 'item' : 'items'}
            </Badge>
          </div>

          <DataTable caption="Order items" minWidth={640} pageSize={false}>
              <thead>
                <tr>
                  <th scope="col">Product / Timber</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit Price (Rs.)</th>
                  <th scope="col">Amount (Rs.)</th>
                  <th scope="col">Action</th>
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
                            updateItem(item.id, 'productName', event.target.value)
                          }
                          placeholder="Enter product or timber name"
                          aria-label="Product or timber name"
                          required
                        />
                        <select
                          value={item.stockItemId}
                          onChange={(event) => updateItem(item.id, 'stockItemId', event.target.value)}
                          aria-label="Stock item to add to when received"
                        >
                          <option value="">Not a stock item</option>
                          {receivableStock.map((stock) => (
                            <option key={stock.id} value={stock.id}>Adds to {stock.itemCode}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(item.id, 'quantity', event.target.value)
                          }
                          placeholder="0"
                          aria-label="Quantity"
                          required
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(event) =>
                            updateItem(item.id, 'unitPrice', event.target.value)
                          }
                          placeholder="0.00"
                          aria-label="Unit price"
                          required
                        />
                      </td>
                      <td className={tableStyles.num}>
                        {formatCurrency(amount)}
                      </td>
                      <td className={tableStyles.actions}>
                        <button
                          type="button"
                          className={styles.removeButton}
                          onClick={() => removeItem(item.id)}
                          disabled={items.length === 1}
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
            </DataTable>

          <div className={styles.addItemRow}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Icon name="plus" size={15} />}
              onClick={addItem}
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
          <div className={styles.message} role="status">
            <Icon name="info" size={17} />
            {error}
          </div>
        )}

        <div className={styles.formFooter}>
          <Link
            href="/procurement/suppliers-purchase-orders"
            className={styles.cancelLink}
          >
            Cancel
          </Link>
          <Button type="submit" disabled={saving} leftIcon={<Icon name="check" size={16} />}>
            Save Purchase Order
          </Button>
        </div>
      </form>
    </div>
  );
}
