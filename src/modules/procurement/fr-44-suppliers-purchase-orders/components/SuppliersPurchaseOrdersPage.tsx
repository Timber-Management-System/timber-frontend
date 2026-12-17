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
import styles from './SuppliersPurchaseOrdersPage.module.css';

type OrderStatus = 'Pending' | 'Approved' | 'Completed' | 'Cancelled';

interface PurchaseOrder {
  id: string;
  supplier: string;
  orderDate: string;
  expectedDate: string;
  amount: number;
  status: OrderStatus;
  itemCount: number;
}

const initialOrders: PurchaseOrder[] = [
  { id: 'PO-2026-001', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-25', expectedDate: '2026-12-05', amount: 185000, status: 'Pending', itemCount: 3 },
  { id: 'PO-2026-002', supplier: 'Greenwood Trading', orderDate: '2026-11-24', expectedDate: '2026-12-02', amount: 245000, status: 'Approved', itemCount: 4 },
  { id: 'PO-2026-003', supplier: 'Ceylon Wood Products', orderDate: '2026-11-22', expectedDate: '2026-11-28', amount: 97500, status: 'Completed', itemCount: 2 },
  { id: 'PO-2026-004', supplier: 'National Timber Mart', orderDate: '2026-11-20', expectedDate: '2026-12-01', amount: 320000, status: 'Pending', itemCount: 5 },
  { id: 'PO-2026-005', supplier: 'Forest Edge Supplies', orderDate: '2026-11-18', expectedDate: '2026-11-27', amount: 142500, status: 'Completed', itemCount: 3 },
  { id: 'PO-2026-006', supplier: 'Lanka Timber Suppliers', orderDate: '2026-11-16', expectedDate: '2026-11-30', amount: 210000, status: 'Approved', itemCount: 4 },
  { id: 'PO-2026-007', supplier: 'Woodline Enterprises', orderDate: '2026-11-14', expectedDate: '2026-11-25', amount: 86500, status: 'Cancelled', itemCount: 2 },
  { id: 'PO-2026-008', supplier: 'Ceylon Wood Products', orderDate: '2026-11-12', expectedDate: '2026-11-22', amount: 178000, status: 'Completed', itemCount: 3 },
];

const statusTone: Record<OrderStatus, 'warn' | 'ok' | 'neutral' | 'crit'> = {
  Pending: 'warn',
  Approved: 'neutral',
  Completed: 'ok',
  Cancelled: 'crit',
};

const formatCurrency = (amount: number) =>
  `Rs. ${amount.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`;

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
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
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);

  const pageSize = 5;

  const filteredOrders = useMemo(() => {
    const term = appliedSearch.trim().toLowerCase();

    return initialOrders.filter((order) => {
      const matchesSearch =
        !term ||
        order.id.toLowerCase().includes(term) ||
        order.supplier.toLowerCase().includes(term);

      const matchesStatus =
        appliedStatus === 'all' || order.status === appliedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [appliedSearch, appliedStatus]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const visibleOrders = filteredOrders.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const pendingCount = initialOrders.filter((order) => order.status === 'Pending').length;
  const approvedCount = initialOrders.filter((order) => order.status === 'Approved').length;
  const completedCount = initialOrders.filter((order) => order.status === 'Completed').length;

  function handleSearch() {
    setAppliedSearch(searchInput);
    setAppliedStatus(statusInput);
    setCurrentPage(1);
    setSelectedOrder(null);
  }

  function handleReset() {
    setSearchInput('');
    setStatusInput('all');
    setAppliedSearch('');
    setAppliedStatus('all');
    setCurrentPage(1);
    setSelectedOrder(null);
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
          <p className={styles.statValue}>{initialOrders.length}</p>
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
                      {order.id}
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
                    <strong>{common.noRecords}</strong>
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

      {selectedOrder && (
        <Card className={styles.detailsCard}>
          <div className={styles.detailsHeading}>
            <div>
              <span className={styles.detailsEyebrow}>PURCHASE ORDER DETAILS</span>
              <h2>{selectedOrder.id}</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              aria-label="Close purchase order details"
              onClick={() => setSelectedOrder(null)}
            >
              <Icon name="close" />
            </Button>
          </div>
          <div className={styles.detailsGrid}>
            <div><span>Supplier</span><strong>{selectedOrder.supplier}</strong></div>
            <div><span>Order date</span><strong>{formatDate(selectedOrder.orderDate)}</strong></div>
            <div><span>Expected delivery</span><strong>{formatDate(selectedOrder.expectedDate)}</strong></div>
            <div><span>Items</span><strong>{selectedOrder.itemCount}</strong></div>
            <div><span>Total amount</span><strong>{formatCurrency(selectedOrder.amount)}</strong></div>
            <div><span>Status</span><Badge tone={statusTone[selectedOrder.status]}>{selectedOrder.status}</Badge></div>
          </div>
        </Card>
      )}
    </main>
  );
}
