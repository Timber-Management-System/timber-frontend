'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import type { BatchCost } from '../types/costing.types';
import { CATEGORIES, formatCurrency, formatVolume, statusLabel } from '../utils';
import styles from './IndividualLogCostDetailsView.module.css';

export function IndividualLogCostDetailsView({
  orders,
  selectedOrderId,
}: {
  orders: BatchCost[];
  selectedOrderId?: string;
}) {
  const [chosen, setChosen] = useState(selectedOrderId);
  const order = orders.find((item) => item.id === chosen) ?? orders[0];

  if (!order) {
    return <Card title="No processing orders">There is no order to show yet.</Card>;
  }

  const costItems = CATEGORIES.map((category) => ({ ...category, amount: order[category.key] }));

  return (
    <div className={styles.page}>
      <PageHeader
        title="Processing Order Cost Details"
        description="Inspect the complete cost breakdown of one processing order."
      />

      <Card title="Select Processing Order" subtitle="Choose an order to view its cost information">
        <div className={styles.logSelector}>
          <div className={styles.selectorField}>
            <label htmlFor="order-select">Processing Order</label>
            <select id="order-select" value={order.id} onChange={(event) => setChosen(event.target.value)}>
              {orders.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.orderNo}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.selectorStatus}>
            <span>Order status</span>
            <Badge tone={order.status === 'COMPLETED' ? 'ok' : 'warn'}>{statusLabel(order.status)}</Badge>
          </div>
        </div>
      </Card>

      <section className={styles.summaryGrid}>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Total Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(order.total)}</strong>
          <span className={styles.summaryNote}>Complete production cost</span>
        </Card>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Input / Output</span>
          <strong className={styles.summaryValue}>
            {formatVolume(order.inputM3)} / {formatVolume(order.outputM3)}
          </strong>
          <span className={styles.summaryNote}>Logs used and timber produced</span>
        </Card>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Cost per m³</span>
          <strong className={styles.summaryValue}>
            {order.costPerM3 === null ? '—' : formatCurrency(order.costPerM3)}
          </strong>
          <span className={styles.summaryNote}>Over the posted output</span>
        </Card>
      </section>

      <Card title="Individual Cost Breakdown" subtitle="Cost components assigned to the selected order">
        <div className={styles.costList}>
          {costItems.map((item) => (
            <div className={styles.costRow} key={item.label}>
              <div className={styles.costInfo}>
                <span className={styles.costIcon}>
                  <Icon name={item.icon} size={21} />
                </span>

                <div>
                  <strong>{item.label}</strong>
                  <span>{item.description}</span>
                </div>
              </div>

              <strong className={styles.costAmount}>{formatCurrency(item.amount)}</strong>
            </div>
          ))}
        </div>

        <div className={styles.totalRow}>
          <span>Total Production Cost</span>
          <strong>{formatCurrency(order.total)}</strong>
        </div>
      </Card>
    </div>
  );
}
