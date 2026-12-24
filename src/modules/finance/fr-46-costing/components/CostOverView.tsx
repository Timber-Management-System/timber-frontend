'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import { CostBreakdownView } from './CostBreakdownView';
import { CostDetailsView } from './CostDetailsView';
import { IndividualLogCostDetailsView } from './IndividualLogCostDetailsView';

import { useRecord } from '@/shared/hooks/useRecord';
import { listBatchCosts } from '../api/costing.api';
import { formatCurrency, formatVolume, statusLabel, totals } from '../utils';
import styles from './CostOverView.module.css';

type CostScreen = 'overview' | 'breakdown' | 'details' | 'individual';

export function CostOverviewView() {
  const [activeScreen, setActiveScreen] = useState<CostScreen>('overview');

  const [selectedOrderId, setSelectedOrderId] = useState<string>();
  const { data, error, loading } = useRecord(listBatchCosts);
  const orders = data ?? [];
  const sum = totals(orders);

  const openIndividualDetails = (orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveScreen('individual');
  };

  const goToOverview = () => {
    setActiveScreen('overview');
  };

  const summary = [
    {
      label: 'Total Production Cost',
      value: formatCurrency(sum.total),
      icon: 'wallet' as const,
      note: 'Across all processing orders',
    },
    { label: 'Processing Orders', value: String(orders.length), icon: 'tree' as const, note: 'Recorded orders' },
    {
      label: 'Average Cost / Order',
      value: formatCurrency(sum.perOrder),
      icon: 'chart' as const,
      note: 'Average production cost',
    },
    {
      label: 'Average Cost / m³',
      value: sum.perM3 === null ? '—' : formatCurrency(sum.perM3),
      icon: 'box' as const,
      note: 'Over posted output',
    },
  ];

  if (!data) {
    return (
      <div className={styles.page}>
        <PageHeader title="Cost Overview" />
        <Card>{loading ? 'Loading…' : error}</Card>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {activeScreen === 'overview' && (
        <>
          <PageHeader
            title="Cost Overview"
            description="Monitor production costs and the cost of each processing order."
          />

          <section className={styles.summaryGrid}>
            {summary.map((item) => (
              <Card key={item.label} className={styles.summaryCard}>
                <div className={styles.summaryTop}>
                  <span className={styles.summaryIcon}>
                    <Icon name={item.icon} size={21} />
                  </span>

                  <span className={styles.summaryLabel}>{item.label}</span>
                </div>

                <h2 className={styles.summaryValue}>{item.value}</h2>

                <p className={styles.summaryNote}>{item.note}</p>
              </Card>
            ))}
          </section>

          <Card title="Production Cost Summary" subtitle="Overall production cost distribution">
            <div className={styles.costSummary}>
              <div className={styles.summaryMetric}>
                <span>Total Input Volume</span>
                <strong>{formatVolume(sum.input)}</strong>
                <small className={styles.metricNote}>Logs used in processing</small>
              </div>

              {sum.categories.map((item) => (
                <div className={styles.summaryMetric} key={item.label}>
                  <div className={styles.distributionInfo}>
                    <span>{item.label}</span>
                    <strong>{formatCurrency(item.amount)}</strong>
                  </div>

                  <div className={styles.distributionTrack}>
                    <div
                      className={styles.distributionFill}
                      style={{ width: `${item.percentage}%` }}
                      role="progressbar"
                      aria-label={`${item.label} distribution`}
                      aria-valuenow={item.percentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    />
                  </div>

                  <span className={styles.distributionPercent}>{item.percentage}% of total production cost</span>
                </div>
              ))}
            </div>

            <div className={styles.sectionAction}>
              <button type="button" className={styles.actionButton} onClick={() => setActiveScreen('breakdown')}>
                View Cost Breakdown
              </button>
            </div>
          </Card>

          <Card title="Recent Order Costs" subtitle="Latest processing orders">
            <DataTable caption="Recent Order Costs" minWidth={720}>
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col" className={tableStyles.num}>
                    Output
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    Total Cost
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col" className={tableStyles.actions}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id}>
                    <td className={tableStyles.mono}>{order.orderNo}</td>
                    <td className={tableStyles.num}>{formatVolume(order.outputM3)}</td>
                    <td className={`${tableStyles.num} ${tableStyles.strong}`}>{formatCurrency(order.total)}</td>
                    <td>
                      <Badge tone={order.status === 'COMPLETED' ? 'ok' : 'warn'}>{statusLabel(order.status)}</Badge>
                    </td>
                    <td className={tableStyles.actions}>
                      <button
                        type="button"
                        className={styles.rowAction}
                        onClick={() => openIndividualDetails(order.id)}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>

            <div className={styles.sectionAction}>
              <button type="button" className={styles.actionButton} onClick={() => setActiveScreen('details')}>
                View All Cost Details
              </button>
            </div>
          </Card>
        </>
      )}

      {activeScreen === 'breakdown' && (
        <>
          <CostBreakdownView orders={orders} />

          <div className={styles.backAction}>
            <button type="button" className={styles.actionButton} onClick={goToOverview}>
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}

      {activeScreen === 'details' && (
        <>
          <CostDetailsView orders={orders} />

          <div className={styles.backAction}>
            <button type="button" className={styles.actionButton} onClick={goToOverview}>
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}

      {activeScreen === 'individual' && (
        <>
          <IndividualLogCostDetailsView orders={orders} selectedOrderId={selectedOrderId} />

          <div className={styles.backAction}>
            <button type="button" className={styles.actionButton} onClick={goToOverview}>
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}
    </div>
  );
}
