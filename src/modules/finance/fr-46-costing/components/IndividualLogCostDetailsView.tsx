
'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import styles from './IndividualLogCostDetailsView.module.css';

type IndividualLogCostDetailsViewProps = {
  selectedLogId?: string;
};

const logs = [
  {
    id: 'LOG-1024',
    species: 'Teak',
    location: 'Main Sawmill',
    volume: 12.5,
    date: '28 Nov 2026',
    labour: 105000,
    transport: 77500,
    processing: 130000,
    status: 'Completed',
  },
  {
    id: 'LOG-1025',
    species: 'Mahogany',
    location: 'Warehouse A',
    volume: 8,
    date: '27 Nov 2026',
    labour: 68000,
    transport: 48000,
    processing: 80000,
    status: 'Completed',
  },
  {
    id: 'LOG-1026',
    species: 'Nedun',
    location: 'Main Sawmill',
    volume: 10.2,
    date: '26 Nov 2026',
    labour: 86700,
    transport: 61200,
    processing: 102000,
    status: 'Pending',
  },
  {
    id: 'LOG-1027',
    species: 'Teak',
    location: 'Warehouse B',
    volume: 9.5,
    date: '25 Nov 2026',
    labour: 80750,
    transport: 57000,
    processing: 95000,
    status: 'Completed',
  },
];

const formatCurrency = (amount: number) =>
  `Rs. ${amount.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  })}`;

export function IndividualLogCostDetailsView({
  selectedLogId,
}: IndividualLogCostDetailsViewProps) {
  const [internalSelectedLogId, setInternalSelectedLogId] =
    useState(selectedLogId ?? logs[0].id);

  const currentLogId = selectedLogId ?? internalSelectedLogId;

  const selectedLog =
    logs.find((log) => log.id === currentLogId) ?? logs[0];

  const handleLogChange = (logId: string) => {
    setInternalSelectedLogId(logId);
  };

  const totalCost =
    selectedLog.labour +
    selectedLog.transport +
    selectedLog.processing;

  const costPerCubicMetre = totalCost / selectedLog.volume;

  const costItems = [
    {
      label: 'Labour Cost',
      description: 'Worker wages allocated to this log',
      amount: selectedLog.labour,
      icon: 'users' as const,
    },
    {
      label: 'Transport Cost',
      description: 'Transportation expenses for this log',
      amount: selectedLog.transport,
      icon: 'truck' as const,
    },
    {
      label: 'Processing Cost',
      description: 'Sawmill and processing expenses',
      amount: selectedLog.processing,
      icon: 'factory' as const,
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title="Individual Log Cost Details"
        description="Inspect the complete production cost breakdown of an individual timber log."
      />

      <Card
        title="Select Timber Log"
        subtitle="Choose a log to view its individual cost information"
      >
        <div className={styles.logSelector}>
          <div className={styles.selectorField}>
            <label htmlFor="log-select">Timber Log ID</label>

            <select
              id="log-select"
              value={selectedLog.id}
              onChange={(event) => handleLogChange(event.target.value)}
            >
              {logs.map((log) => (
                <option key={log.id} value={log.id}>
                  {log.id} — {log.species}
                </option>
              ))}
            </select>
          </div>

          <Badge
            tone={selectedLog.status === 'Completed' ? 'ok' : 'warn'}
          >
            {selectedLog.status}
          </Badge>
        </div>
      </Card>

      <section className={styles.summaryGrid}>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Total Log Cost</span>
          <strong className={styles.summaryValue}>
            {formatCurrency(totalCost)}
          </strong>
          <span className={styles.summaryNote}>
            Complete production cost
          </span>
        </Card>

        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Log Volume</span>
          <strong className={styles.summaryValue}>
            {selectedLog.volume.toFixed(1)} m³
          </strong>
          <span className={styles.summaryNote}>
            Recorded timber volume
          </span>
        </Card>

        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Cost per m³</span>
          <strong className={styles.summaryValue}>
            {formatCurrency(costPerCubicMetre)}
          </strong>
          <span className={styles.summaryNote}>
            Average cost by volume
          </span>
        </Card>
      </section>

      <Card
        title="Log Information"
        subtitle="Basic information about the selected timber log"
      >
        <div className={styles.logInfoGrid}>
          <div className={styles.infoItem}>
            <span>Log ID</span>
            <strong className={styles.logId}>{selectedLog.id}</strong>
          </div>

          <div className={styles.infoItem}>
            <span>Timber Species</span>
            <strong>{selectedLog.species}</strong>
          </div>

          <div className={styles.infoItem}>
            <span>Location</span>
            <strong>{selectedLog.location}</strong>
          </div>

          <div className={styles.infoItem}>
            <span>Recorded Date</span>
            <strong>{selectedLog.date}</strong>
          </div>

          <div className={styles.infoItem}>
            <span>Log Volume</span>
            <strong>{selectedLog.volume.toFixed(1)} m³</strong>
          </div>
        </div>
      </Card>

      <Card
        title="Individual Cost Breakdown"
        subtitle="Cost components assigned to the selected timber log"
      >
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

              <strong className={styles.costAmount}>
                {formatCurrency(item.amount)}
              </strong>
            </div>
          ))}
        </div>

        <div className={styles.totalRow}>
          <span>Total Production Cost</span>
          <strong>{formatCurrency(totalCost)}</strong>
        </div>
      </Card>

      <Card
        title="Cost Calculation"
        subtitle="Calculated cost per cubic metre"
      >
        <div className={styles.calculation}>
          <div>
            <span>Total Production Cost</span>
            <strong>{formatCurrency(totalCost)}</strong>
          </div>

          <Icon name="info" size={19} />

          <div>
            <span>Total Timber Volume</span>
            <strong>{selectedLog.volume.toFixed(1)} m³</strong>
          </div>

          <div className={styles.calculationResult}>
            <span>Cost per Cubic Metre</span>
            <strong>{formatCurrency(costPerCubicMetre)}</strong>
          </div>
        </div>
      </Card>

      <div className={styles.footerNote}>
        <Icon name="info" size={17} />
        <span>
          These are sample figures for the current interface. Actual
          individual log cost details will be connected through the backend API.
        </span>
      </div>
    </div>
  );
}
