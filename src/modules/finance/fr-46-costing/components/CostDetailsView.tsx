import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Badge } from '@/shared/components/ui/Badge';

import type { BatchCost } from '../types/costing.types';
import { formatCurrency, formatVolume, statusLabel, totals } from '../utils';
import styles from './CostDetailsView.module.css';

export function CostDetailsView({ orders }: { orders: BatchCost[] }) {
  const { total: totalCost, categories } = totals(orders);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cost Details"
        description="View detailed production expenses and cost records for each processing order."
      />

      <section className={styles.summaryGrid}>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Total Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(totalCost)}</strong>
          <span className={styles.summaryNote}>All recorded expenses</span>
        </Card>

        {categories.map((category) => (
          <Card key={category.key} className={styles.summaryCard}>
            <span className={styles.summaryLabel}>{category.label}</span>
            <strong className={styles.summaryValue}>{formatCurrency(category.amount)}</strong>
            <span className={styles.summaryNote}>{category.description}</span>
          </Card>
        ))}
      </section>

      <Card title="Processing Order Costs" subtitle="Cost details recorded for each processing order">
        <DataTable caption="Processing Order Costs" minWidth={960}>
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col" className={tableStyles.num}>
                Input
              </th>
              <th scope="col" className={tableStyles.num}>
                Output
              </th>
              {categories.map((category) => (
                <th key={category.key} scope="col" className={tableStyles.num}>
                  {category.label}
                </th>
              ))}
              <th scope="col" className={tableStyles.num}>
                Total Cost
              </th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className={tableStyles.mono}>{order.orderNo}</td>
                <td className={tableStyles.num}>{formatVolume(order.inputM3)}</td>
                <td className={tableStyles.num}>{formatVolume(order.outputM3)}</td>
                {categories.map((category) => (
                  <td key={category.key} className={tableStyles.num}>
                    {formatCurrency(order[category.key])}
                  </td>
                ))}
                <td className={`${tableStyles.num} ${tableStyles.strong}`}>{formatCurrency(order.total)}</td>
                <td>
                  <Badge tone={order.status === 'COMPLETED' ? 'ok' : 'warn'}>{statusLabel(order.status)}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Card>
    </div>
  );
}
