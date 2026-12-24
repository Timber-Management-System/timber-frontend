'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';

import messages from '../messages.en.json';
import { listPurchaseOrders } from '../api/procurement.api';
import { useRecord } from '@/shared/hooks/useRecord';
import type { OrderStatus } from '../types/suppliers-purchase-orders.types';
import styles from './SuppliersPurchaseOrdersPage.module.css';

const statusTone: Record<OrderStatus, 'warn' | 'ok' | 'neutral' | 'crit'> = {
  Draft: 'neutral',
  Pending: 'warn',
  Approved: 'neutral',
  Completed: 'ok',
  Cancelled: 'crit',
};

const formatCurrency = (amount: number) =>
  `Rs. ${amount.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`;

const formatDate = (date: string) =>
  !date ? '—' : new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export function SuppliersPurchaseOrdersPage() {
  const router = useRouter();
  const copy = messages.purchaseOrders;
  const common = messages.common;

  const [searchInput, setSearchInput] = useState('');
  const [statusInput, setStatusInput] = useState('all');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const { data, error, loading } = useRecord(listPurchaseOrders);
  const orders = useMemo(() => data ?? [], [data]);

  const pageSize = 5;

  const filteredOrders = useMemo(() => {
    const term = appliedSearch.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.number.toLowerCase().includes(term) ||
        order.supplier.toLowerCase().includes(term);

      const matchesStatus =
        appliedStatus === 'all' || order.status === appliedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [orders, appliedSearch, appliedStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const visibleOrders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const pendingCount = orders.filter((order) => order.status === 'Pending').length;
  const approvedCount = orders.filter((order) => order.status === 'Approved').length;
  const completedCount = orders.filter((order) => order.status === 'Completed').length;

  function handleSearch() {
    setAppliedSearch(searchInput);
    setAppliedStatus(statusInput);
    setCurrentPage(1);
  }

  function handleReset() {
    setSearchInput('');
    setStatusInput('all');
    setAppliedSearch('');
    setAppliedStatus('all');
    setCurrentPage(1);
  }

  return (
    <main className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: common.dashboard, href: '/dashboard' },
          { label: common.procurement },
          { label: copy.title },
        ]}
        title={copy.title}
        description={copy.description}
        actions={
          <Button
            leftIcon={<Icon name="plus" size={17} />}
            onClick={() => {
              router.push('/procurement/suppliers-purchase-orders/create');
            }}
          >
            {copy.create}
          </Button>
        }
      />

      <section className={styles.statsGrid} aria-label="Purchase order summary">
        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.totalOrders}</span>
            <span className={styles.statIcon}><Icon name="clipboard" size={19} /></span>
          </div>
          <p className={styles.statValue}>{orders.length}</p>
          <p className={styles.statHint}>All purchase orders</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.pendingOrders}</span>
            <span className={`${styles.statIcon} ${styles.warningIcon}`}><Icon name="clock" size={19} /></span>
          </div>
          <p className={styles.statValue}>{pendingCount}</p>
          <p className={styles.statHint}>Awaiting approval</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.approvedOrders}</span>
            <span className={`${styles.statIcon} ${styles.approvedIcon}`}><Icon name="check" size={19} /></span>
          </div>
          <p className={styles.statValue}>{approvedCount}</p>
          <p className={styles.statHint}>Approved for processing</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.completedOrders}</span>
            <span className={`${styles.statIcon} ${styles.completedIcon}`}><Icon name="box" size={19} /></span>
          </div>
          <p className={styles.statValue}>{completedCount}</p>
          <p className={styles.statHint}>Successfully completed</p>
        </Card>
      </section>

      <Card className={styles.listCard} flush>
        <div className={styles.filterArea}>
          <div className={styles.searchField}>
            <Icon name="search" size={18} />
            <input
              aria-label={copy.searchPlaceholder}
              placeholder={copy.searchPlaceholder}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleSearch();
              }}
            />
          </div>

          <select
            className={styles.statusSelect}
            aria-label={copy.allStatuses}
            value={statusInput}
            onChange={(event) => setStatusInput(event.target.value)}
          >
            <option value="all">{copy.allStatuses}</option>
            <option value="Draft">Draft</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <div className={styles.filterActions}>
            <Button onClick={handleSearch} leftIcon={<Icon name="search" size={16} />}>
              {copy.search}
            </Button>
            <Button variant="secondary" onClick={handleReset}>
              {copy.reset}
            </Button>
          </div>
        </div>

        <div className={styles.tableHeader}>
          <div>
            <h2>{copy.title}</h2>
            <p>{filteredOrders.length} records found</p>
          </div>
          <span className={styles.recordCount}>{filteredOrders.length} records</span>
        </div>

        <DataTable caption="Purchase orders" minWidth={760}>
            <thead>
              <tr>
                <th scope="col">{copy.poNumber}</th>
                <th scope="col">{copy.supplier}</th>
                <th scope="col">{copy.orderDate}</th>
                <th scope="col">{copy.expectedDate}</th>
                <th scope="col" className={tableStyles.num}>{copy.totalAmount}</th>
                <th scope="col">{copy.status}</th>
                <th scope="col">{copy.action}</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link
                      href={`/procurement/suppliers-purchase-orders/${order.id}`}
                      className={styles.orderLink}
                    >
                      {order.number}
                    </Link>
                  </td>
                  <td>
                    <span className={styles.supplierName}>{order.supplier}</span>
                  </td>
                  <td>{formatDate(order.orderDate)}</td>
                  <td>{formatDate(order.expectedDate)}</td>
                  <td className={tableStyles.num}>{formatCurrency(order.amount)}</td>
                  <td>
                    <Badge tone={statusTone[order.status]}>{order.status}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => router.push(`/procurement/suppliers-purchase-orders/${order.id}`)}
                      leftIcon={<Icon name="eye" size={15} />}
                    >
                      {copy.view}
                    </Button>
                  </td>
                </tr>
              ))}
              {visibleOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.emptyState}>
                    <Icon name="inbox" size={28} />
                    <strong>{loading ? 'Loading…' : (error ?? common.noRecords)}</strong>
                    <span>Try changing your search or filters.</span>
                  </td>
                </tr>
              )}
            </tbody>
          </DataTable>

        <div className={styles.pagination}>
          <span>
            Showing {filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
            {'–'}
            {Math.min(currentPage * pageSize, filteredOrders.length)} of {filteredOrders.length}
          </span>
          <div className={styles.pageControls}>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            >
              <Icon name="chevronRight" size={14} />
              {common.previous}
            </Button>
            <span className={styles.pageNumber}>
              {common.page} {currentPage} {common.of} {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            >
              {common.next}
              <Icon name="chevronRight" size={14} />
            </Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
