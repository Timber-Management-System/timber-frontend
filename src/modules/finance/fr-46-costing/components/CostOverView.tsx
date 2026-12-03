
'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import { CostBreakdownView } from './CostBreakdownView';
import { CostDetailsView } from './CostDetailsView';
import { IndividualLogCostDetailsView } from './IndividualLogCostDetailsView';

import styles from './CostOverView.module.css';

type CostScreen =
  | 'overview'
  | 'breakdown'
  | 'details'
  | 'individual';

const summary = [
  {
    label: 'Total Production Cost',
    value: 'Rs. 2,450,000',
    icon: 'wallet' as const,
    note: 'Across all production logs',
  },
  {
    label: 'Total Logs',
    value: '128',
    icon: 'tree' as const,
    note: 'Recorded logs',
  },
  {
    label: 'Average Cost / Log',
    value: 'Rs. 19,140',
    icon: 'chart' as const,
    note: 'Average production cost',
  },
  {
    label: 'Average Cost / m³',
    value: 'Rs. 24,500',
    icon: 'box' as const,
    note: 'Cost per cubic metre',
  },
];

const recentCosts = [
  {
    id: 'LOG-1024',
    species: 'Teak',
    location: 'Main Sawmill',
    volume: '12.5 m³',
    cost: 'Rs. 312,500',
    status: 'Completed',
  },
  {
    id: 'LOG-1025',
    species: 'Mahogany',
    location: 'Warehouse A',
    volume: '8.0 m³',
    cost: 'Rs. 196,000',
    status: 'Completed',
  },
  {
    id: 'LOG-1026',
    species: 'Nedun',
    location: 'Main Sawmill',
    volume: '10.2 m³',
    cost: 'Rs. 249,900',
    status: 'Pending',
  },
  {
    id: 'LOG-1027',
    species: 'Teak',
    location: 'Warehouse B',
    volume: '9.5 m³',
    cost: 'Rs. 232,750',
    status: 'Completed',
  },
];

export function CostOverviewView() {
  const [activeScreen, setActiveScreen] =
    useState<CostScreen>('overview');

  const [selectedLogId, setSelectedLogId] =
    useState('LOG-1024');

  const openIndividualDetails = (logId: string) => {
    setSelectedLogId(logId);
    setActiveScreen('individual');
  };

  const goToOverview = () => {
    setActiveScreen('overview');
  };

  return (
    <div className={styles.page}>
      {activeScreen === 'overview' && (
        <>
          <PageHeader
            title="Cost Overview"
            description="Monitor production costs and individual log cost performance."
          />

          <section className={styles.summaryGrid}>
            {summary.map((item) => (
              <Card key={item.label} className={styles.summaryCard}>
                <div className={styles.summaryTop}>
                  <span className={styles.summaryIcon}>
                    <Icon name={item.icon} size={21} />
                  </span>

                  <span className={styles.summaryLabel}>
                    {item.label}
                  </span>
                </div>

                <h2 className={styles.summaryValue}>
                  {item.value}
                </h2>

                <p className={styles.summaryNote}>
                  {item.note}
                </p>
              </Card>
            ))}
          </section>

          <Card
            title="Production Cost Summary"
            subtitle="Overall cost distribution"
          >
            <div className={styles.costSummary}>
              <div className={styles.summaryMetric}>
                <span>Total Timber Volume</span>
                <strong>100.2 m³</strong>
              </div>

              <div className={styles.summaryMetric}>
                <span>Labour Cost</span>
                <strong>Rs. 850,000</strong>
              </div>

              <div className={styles.summaryMetric}>
                <span>Transport Cost</span>
                <strong>Rs. 620,000</strong>
              </div>

              <div className={styles.summaryMetric}>
                <span>Processing Cost</span>
                <strong>Rs. 980,000</strong>
              </div>
            </div>

            <div className={styles.sectionAction}>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setActiveScreen('breakdown')}
              >
                View Cost Breakdown
                <Icon name="arrowUpRight" size={16} />
              </button>
            </div>
          </Card>

          <Card
            title="Recent Log Costs"
            subtitle="Latest individual log cost records"
          >
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Log ID</th>
                    <th>Species</th>
                    <th>Location</th>
                    <th>Volume</th>
                    <th>Total Cost</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {recentCosts.map((item) => (
                    <tr key={item.id}>
                      <td className={styles.logId}>
                        {item.id}
                      </td>

                      <td>{item.species}</td>
                      <td>{item.location}</td>
                      <td>{item.volume}</td>

                      <td className={styles.costValue}>
                        {item.cost}
                      </td>

                      <td>
                        <Badge
                          tone={
                            item.status === 'Completed'
                              ? 'ok'
                              : 'warn'
                          }
                        >
                          {item.status}
                        </Badge>
                      </td>

                      <td>
                        <button
                          type="button"
                          className={styles.rowAction}
                          onClick={() =>
                            openIndividualDetails(item.id)
                          }
                        >
                          View Details
                          <Icon name="arrowUpRight" size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.sectionAction}>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setActiveScreen('details')}
              >
                View All Cost Details
                <Icon name="arrowUpRight" size={16} />
              </button>
            </div>
          </Card>

          <div className={styles.footerNote}>
            <Icon name="info" size={17} />

            <span>
              The figures displayed are sample data for the current
              interface. Live costing data will be connected through
              the backend API.
            </span>
          </div>
        </>
      )}

      {activeScreen === 'breakdown' && (
        <>
          <CostBreakdownView />

          <div className={styles.backAction}>
            <button
              type="button"
              className={styles.actionButton}
              onClick={goToOverview}
            >
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}

      {activeScreen === 'details' && (
        <>
          <CostDetailsView />

          <div className={styles.backAction}>
            <button
              type="button"
              className={styles.actionButton}
              onClick={goToOverview}
            >
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}

      {activeScreen === 'individual' && (
        <>
          <IndividualLogCostDetailsView
            selectedLogId={selectedLogId}
          />

          <div className={styles.backAction}>
            <button
              type="button"
              className={styles.actionButton}
              onClick={goToOverview}
            >
              <Icon name="arrowLeft" size={16} />
              Back to Cost Overview
            </button>
          </div>
        </>
      )}
    </div>
  );
}
