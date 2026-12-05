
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

const costBreakdown = [
  {
    label: 'Labour Cost',
    value: 'Rs. 850,000',
    percentage: 34.7,
  },
  {
    label: 'Transport Cost',
    value: 'Rs. 620,000',
    percentage: 25.3,
  },
  {
    label: 'Processing Cost',
    value: 'Rs. 980,000',
    percentage: 40,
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
            subtitle="Overall production cost distribution"
          >
            <div className={styles.costSummary}>
              <div className={styles.summaryMetric}>
                <span>Total Timber Volume</span>
                <strong>100.2 m³</strong>
                <small className={styles.metricNote}>
                  Total recorded production volume
                </small>
              </div>

              {costBreakdown.map((item) => (
                <div
                  className={styles.summaryMetric}
                  key={item.label}
                >
                  <div className={styles.distributionInfo}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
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

                  <span className={styles.distributionPercent}>
                    {item.percentage}% of total production cost
                  </span>
                </div>
              ))}
            </div>

            <div className={styles.sectionAction}>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setActiveScreen('breakdown')}
              >
                View Cost Breakdown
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
