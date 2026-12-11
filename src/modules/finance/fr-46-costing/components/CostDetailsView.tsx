import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Badge } from '@/shared/components/ui/Badge';
import { Icon } from '@/shared/components/ui/Icon';

import styles from './CostDetailsView.module.css';

const costRecords = [
  {
    id: 'LOG-1024',
    species: 'Teak',
    location: 'Main Sawmill',
    volume: '12.5 m³',
    labour: 105000,
    transport: 77500,
    processing: 130000,
    status: 'Completed',
    date: '28 Nov 2026',
  },
  {
    id: 'LOG-1025',
    species: 'Mahogany',
    location: 'Warehouse A',
    volume: '8.0 m³',
    labour: 68000,
    transport: 48000,
    processing: 80000,
    status: 'Completed',
    date: '27 Nov 2026',
  },
  {
    id: 'LOG-1026',
    species: 'Nedun',
    location: 'Main Sawmill',
    volume: '10.2 m³',
    labour: 86700,
    transport: 61200,
    processing: 102000,
    status: 'Pending',
    date: '26 Nov 2026',
  },
  {
    id: 'LOG-1027',
    species: 'Teak',
    location: 'Warehouse B',
    volume: '9.5 m³',
    labour: 80750,
    transport: 57000,
    processing: 95000,
    status: 'Completed',
    date: '25 Nov 2026',
  },
];

const formatCurrency = (amount: number) => `Rs. ${amount.toLocaleString('en-US')}`;

export function CostDetailsView() {
  const totalLabour = costRecords.reduce((sum, item) => sum + item.labour, 0);
  const totalTransport = costRecords.reduce((sum, item) => sum + item.transport, 0);
  const totalProcessing = costRecords.reduce((sum, item) => sum + item.processing, 0);
  const totalCost = totalLabour + totalTransport + totalProcessing;

  return (
    <div className={styles.page}>
      <PageHeader
        title="Cost Details"
        description="View detailed production expenses and cost records for each timber log."
      />

      <section className={styles.summaryGrid}>
        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Total Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(totalCost)}</strong>
          <span className={styles.summaryNote}>All recorded expenses</span>
        </Card>

        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Labour Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(totalLabour)}</strong>
          <span className={styles.summaryNote}>Worker wages</span>
        </Card>

        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Transport Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(totalTransport)}</strong>
          <span className={styles.summaryNote}>Transportation expenses</span>
        </Card>

        <Card className={styles.summaryCard}>
          <span className={styles.summaryLabel}>Processing Cost</span>
          <strong className={styles.summaryValue}>{formatCurrency(totalProcessing)}</strong>
          <span className={styles.summaryNote}>Sawmill expenses</span>
        </Card>
      </section>

      <Card title="Individual Cost Records" subtitle="Cost details recorded for each production log">
        <DataTable caption="Individual Cost Records" minWidth={960}>
          <thead>
            <tr>
              <th scope="col">Log ID</th>
              <th scope="col">Species</th>
              <th scope="col">Location</th>
              <th scope="col" className={tableStyles.num}>
                Volume
              </th>
              <th scope="col" className={tableStyles.num}>
                Labour
              </th>
              <th scope="col" className={tableStyles.num}>
                Transport
              </th>
              <th scope="col" className={tableStyles.num}>
                Processing
              </th>
              <th scope="col" className={tableStyles.num}>
                Total Cost
              </th>
              <th scope="col">Status</th>
            </tr>
          </thead>

          <tbody>
            {costRecords.map((item) => {
              const rowTotal = item.labour + item.transport + item.processing;

              return (
                <tr key={item.id}>
                  <td className={tableStyles.mono}>{item.id}</td>
                  <td>{item.species}</td>
                  <td>{item.location}</td>
                  <td className={tableStyles.num}>{item.volume}</td>
                  <td className={tableStyles.num}>{formatCurrency(item.labour)}</td>
                  <td className={tableStyles.num}>{formatCurrency(item.transport)}</td>
                  <td className={tableStyles.num}>{formatCurrency(item.processing)}</td>
                  <td className={`${tableStyles.num} ${tableStyles.strong}`}>{formatCurrency(rowTotal)}</td>
                  <td>
                    <Badge tone={item.status === 'Completed' ? 'ok' : 'warn'}>{item.status}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </Card>

      <Card title="Cost Record Information" subtitle="Additional record details">
        <div className={styles.recordInfo}>
          <div className={styles.infoItem}>
            <Icon name="calendar" size={19} />
            <div>
              <span>Latest Record Date</span>
              <strong>28 Nov 2026</strong>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Icon name="tree" size={19} />
            <div>
              <span>Total Logs Recorded</span>
              <strong>{costRecords.length} Logs</strong>
            </div>
          </div>

          <div className={styles.infoItem}>
            <Icon name="check" size={19} />
            <div>
              <span>Completed Records</span>
              <strong>{costRecords.filter((item) => item.status === 'Completed').length}</strong>
            </div>
          </div>
        </div>
      </Card>

      <div className={styles.footerNote}>
        <Icon name="info" size={17} />
        <span>
          These are sample records for the current interface. Actual cost information will be retrieved from the backend
          API.
        </span>
      </div>
    </div>
  );
}
