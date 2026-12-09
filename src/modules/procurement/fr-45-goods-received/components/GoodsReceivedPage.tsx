'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import styles from './GoodsReceivedPage.module.css';

type GRNStatus = 'Received' | 'Pending';

type GoodsReceivedNote = {
  id: string;
  poNumber: string;
  supplier: string;
  receivedDate: string;
  quantity: number;
  status: GRNStatus;
};

const initialGRNs: GoodsReceivedNote[] = [
  { id: 'GRN-2026-001', poNumber: 'PO-2026-001', supplier: 'Lanka Timber Suppliers', receivedDate: '2026-11-25', quantity: 150, status: 'Received' },
  { id: 'GRN-2026-002', poNumber: 'PO-2026-002', supplier: 'Green Wood Industries', receivedDate: '2026-11-24', quantity: 200, status: 'Received' },
  { id: 'GRN-2026-003', poNumber: 'PO-2026-003', supplier: 'Forest Products Lanka', receivedDate: '2026-11-23', quantity: 75, status: 'Pending' },
  { id: 'GRN-2026-004', poNumber: 'PO-2026-004', supplier: 'National Timber Mart', receivedDate: '2026-11-22', quantity: 120, status: 'Received' },
  { id: 'GRN-2026-005', poNumber: 'PO-2026-005', supplier: 'Prime Packaging Solutions', receivedDate: '2026-11-21', quantity: 300, status: 'Received' },
  { id: 'GRN-2026-006', poNumber: 'PO-2026-006', supplier: 'Ceylon Forest Resources', receivedDate: '2026-11-20', quantity: 90, status: 'Pending' },
  { id: 'GRN-2026-007', poNumber: 'PO-2026-007', supplier: 'Lanka Timber Suppliers', receivedDate: '2026-11-19', quantity: 180, status: 'Received' },
  { id: 'GRN-2026-008', poNumber: 'PO-2026-008', supplier: 'ABC Hardware', receivedDate: '2026-11-18', quantity: 50, status: 'Received' },
];

export function GoodsReceivedPage() {
  const [grns] = useState(initialGRNs);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All Statuses');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('All Statuses');
  const [appliedDateFrom, setAppliedDateFrom] = useState('');
  const [appliedDateTo, setAppliedDateTo] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = appliedSearch.toLowerCase();

    return grns.filter((grn) => {
      const matchesSearch =
        grn.id.toLowerCase().includes(term) ||
        grn.poNumber.toLowerCase().includes(term) ||
        grn.supplier.toLowerCase().includes(term);

      const matchesStatus =
        appliedStatus === 'All Statuses' || grn.status === appliedStatus;

      const matchesFrom =
        !appliedDateFrom || grn.receivedDate >= appliedDateFrom;

      const matchesTo =
        !appliedDateTo || grn.receivedDate <= appliedDateTo;

      return matchesSearch && matchesStatus && matchesFrom && matchesTo;
    });
  }, [grns, appliedSearch, appliedStatus, appliedDateFrom, appliedDateTo]);

  const pageSize = 5;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleGRNs = filtered.slice((page - 1) * pageSize, page * pageSize);

  const receivedCount = grns.filter((grn) => grn.status === 'Received').length;
  const pendingCount = grns.filter((grn) => grn.status === 'Pending').length;

  function applyFilters() {
    setAppliedSearch(search);
    setAppliedStatus(status);
    setAppliedDateFrom(dateFrom);
    setAppliedDateTo(dateTo);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setStatus('All Statuses');
    setDateFrom('');
    setDateTo('');
    setAppliedSearch('');
    setAppliedStatus('All Statuses');
    setAppliedDateFrom('');
    setAppliedDateTo('');
    setPage(1);
  }

  return (
    <div className={styles.page}>
      <PageHeader
        title="Goods Received Notes"
        breadcrumb={[
          { label: 'Dashboard', href: '/dashboard' },
          { label: 'Procurement' },
          { label: 'Goods Received Notes' },
        ]}
        description="View and manage goods received from suppliers."
        actions={
          <Link href="/procurement/goods-received/create" className={styles.addLink}>
            <Icon name="plus" size={17} />
            Add New GRN
          </Link>
        }
      />

      <div className={styles.stats}>
        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Total GRNs</span>
          <strong className={styles.statValue}>{grns.length}</strong>
          <span className={styles.statHint}>All goods received notes</span>
        </Card>

        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Received</span>
          <strong className={styles.statValue}>{receivedCount}</strong>
          <span className={styles.statHint}>Goods received records</span>
        </Card>

        <Card className={styles.statCard}>
          <span className={styles.statLabel}>Pending</span>
          <strong className={styles.statValue}>{pendingCount}</strong>
          <span className={styles.statHint}>Awaiting completion</span>
        </Card>
      </div>

      <Card className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <label className={styles.field}>
            <span>Search GRN / PO / Supplier</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && applyFilters()}
              placeholder="Enter GRN number, PO number or supplier"
            />
          </label>

          <label className={styles.field}>
            <span>Status</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option>All Statuses</option>
              <option>Received</option>
              <option>Pending</option>
            </select>
          </label>

          <label className={styles.field}>
            <span>Received Date From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>

          <label className={styles.field}>
            <span>Received Date To</span>
            <input
              type="date"
              min={dateFrom || undefined}
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>

          <div className={styles.filterActions}>
            <Button onClick={applyFilters} leftIcon={<Icon name="search" size={16} />}>
              Filter
            </Button>
            <Button variant="secondary" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </div>
      </Card>

      <Card
        className={styles.tableCard}
        title="Goods Received Notes"
        subtitle={`${filtered.length} goods received records`}
      >
        <DataTable caption="Goods received notes" minWidth={760}>
            <thead>
              <tr>
                <th scope="col">GRN Number</th>
                <th scope="col">PO Number</th>
                <th scope="col">Supplier</th>
                <th scope="col">Received Date</th>
                <th scope="col">Quantity</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>

            <tbody>
              {visibleGRNs.map((grn) => (
                <tr key={grn.id}>
                  <td className={tableStyles.mono}>{grn.id}</td>
                  <td>{grn.poNumber}</td>
                  <td>
                    <span className={styles.supplierName}>{grn.supplier}</span>
                  </td>
                  <td>
                    {new Date(`${grn.receivedDate}T00:00:00`).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td>{grn.quantity.toLocaleString('en-US')}</td>
                  <td>
                    <Badge tone={grn.status === 'Received' ? 'ok' : 'warn'}>
                      {grn.status}
                    </Badge>
                  </td>
                  <td>
                    <Link
                      href={`/procurement/goods-received/${grn.id}`}
                      className={styles.actionLink}
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}

              {visibleGRNs.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    No goods received records found.
                  </td>
                </tr>
              )}
            </tbody>
          </DataTable>

        <div className={styles.pagination}>
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} records
          </span>

          <div className={styles.pageButtons}>
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </Button>

            <span className={styles.pageNumber}>
              Page {page} of {totalPages}
            </span>

            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
