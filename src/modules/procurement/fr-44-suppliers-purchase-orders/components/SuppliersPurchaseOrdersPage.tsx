'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { api } from '@/shared/lib/api-client';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';

import messages from '../messages.en.json';
import styles from './SuppliersPurchaseOrdersPage.module.css';

type OrderStatus = 'Pending' | 'Approved' | 'Completed' | 'Cancelled';

interface BackendPurchaseOrder {
  id: number;
  poNo: string;
  supplierId: number;
  orderDate: string | null;
  expectedDate: string | null;
  totalLkr: number;
  status: string;
}

interface BackendSupplier {
  id: number;
  name: string;
}

interface PageResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
}

interface PurchaseOrder {
  id: number;
  poNo: string;
  supplier: string;
  orderDate: string;
  expectedDate: string;
  amount: number;
  status: OrderStatus;
  itemCount: number | null;
}

const statusTone: Record<OrderStatus, 'warn' | 'ok' | 'neutral' | 'crit'> = {
  Pending: 'warn',
  Approved: 'neutral',
  Completed: 'ok',
  Cancelled: 'crit',
};

function mapStatus(status: string): OrderStatus {
  const value = status.toUpperCase();

  if (['APPROVED'].includes(value)) return 'Approved';
  if (['COMPLETED', 'RECEIVED', 'CLOSED'].includes(value)) return 'Completed';
  if (['CANCELLED', 'CANCELED', 'VOIDED'].includes(value)) return 'Cancelled';

  return 'Pending';
}

const formatCurrency = (amount: number) =>
  `Rs. ${amount.toLocaleString('en-LK', { maximumFractionDigits: 2 })}`;

const formatDate = (date: string | null) => {
  if (!date) return 'â€”';

  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export function SuppliersPurchaseOrdersPage() {
  const router = useRouter();
  const copy = messages.purchaseOrders;
  const common = messages.common;

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusInput, setStatusInput] = useState('all');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);

  const pageSize = 5;

  useEffect(() => {
    let active = true;

    async function loadOrders() {
      try {
        setLoading(true);
        setError('');

        const [orderResponse, supplierResponse] = await Promise.all([
          api.get<PageResponse<BackendPurchaseOrder>>(
            '/procurement/purchase-orders',
            { query: { page: 1, pageSize: 100 } },
          ),
          api.get<PageResponse<BackendSupplier>>(
            '/procurement/suppliers',
            { query: { page: 1, pageSize: 100 } },
          ),
        ]);

        if (!active) return;

        const supplierNames = new Map(
          supplierResponse.items.map((supplier) => [
            supplier.id,
            supplier.name,
          ]),
        );

        const mappedOrders = orderResponse.items.map((order) => ({
          id: order.id,
          poNo: order.poNo || String(order.id),
          supplier: supplierNames.get(order.supplierId) ?? `Supplier #${order.supplierId}`,
          orderDate: order.orderDate ?? '',
          expectedDate: order.expectedDate ?? '',
          amount: Number(order.totalLkr ?? 0),
          status: mapStatus(order.status),
          itemCount: null,
        }));

        setOrders(mappedOrders);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load purchase orders from the backend.',
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOrders();

    return () => {
      active = false;
    };
  }, []);

  const filteredOrders = useMemo(() => {
    const term = appliedSearch.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        (order.poNo || '').toLowerCase().includes(term) ||
        String(order.id).includes(term) ||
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
            onClick={() => router.push('/procurement/suppliers-purchase-orders/create')}
          >
            {copy.create}
          </Button>
        }
      />

      {error && (
        <Card>
          <p role="alert">Could not load purchase orders: {error}</p>
          <Button onClick={() => window.location.reload()}>Retry</Button>
        </Card>
      )}

      <section className={styles.statsGrid} aria-label="Purchase order summary">
        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.totalOrders}</span>
            <span className={styles.statIcon}><Icon name="clipboard" size={19} /></span>
          </div>
          <p className={styles.statValue}>{loading ? 'â€”' : orders.length}</p>
          <p className={styles.statHint}>Loaded purchase orders</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.pendingOrders}</span>
            <span className={`${styles.statIcon} ${styles.warningIcon}`}><Icon name="clock" size={19} /></span>
          </div>
          <p className={styles.statValue}>{loading ? 'â€”' : pendingCount}</p>
          <p className={styles.statHint}>Awaiting approval</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.approvedOrders}</span>
            <span className={`${styles.statIcon} ${styles.approvedIcon}`}><Icon name="check" size={19} /></span>
          </div>
          <p className={styles.statValue}>{loading ? 'â€”' : approvedCount}</p>
          <p className={styles.statHint}>Approved for processing</p>
        </Card>

        <Card className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statLabel}>{copy.completedOrders}</span>
            <span className={`${styles.statIcon} ${styles.completedIcon}`}><Icon name="box" size={19} /></span>
          </div>
          <p className={styles.statValue}>{loading ? 'â€”' : completedCount}</p>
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
            <p>{loading ? 'Loading records...' : `${filteredOrders.length} records found`}</p>
          </div>
          <span className={styles.recordCount}>{filteredOrders.length} records</span>
        </div>

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{copy.poNumber}</th>
                <th>{copy.supplier}</th>
                <th>{copy.orderDate}</th>
                <th>{copy.expectedDate}</th>
                <th className={styles.amountColumn}>{copy.totalAmount}</th>
                <th>{copy.status}</th>
                <th>{copy.action}</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link
                      href={`/procurement/suppliers-purchase-orders/${encodeURIComponent(String(order.id))}`}
                      className={styles.orderLink}
                    >
                      {order.id}
                    </Link>
                  </td>
                  <td><span className={styles.supplierName}>{order.supplier}</span></td>
                  <td>{formatDate(order.orderDate)}</td>
                  <td>{formatDate(order.expectedDate)}</td>
                  <td className={styles.amountColumn}>{formatCurrency(order.amount)}</td>
                  <td><Badge tone={statusTone[order.status]}>{order.status}</Badge></td>
                  <td>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedOrder(order)}
                      leftIcon={<Icon name="eye" size={15} />}
                    >
                      {copy.view}
                    </Button>
                  </td>
                </tr>
              ))}

              {!loading && visibleOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className={styles.emptyState}>
                    <Icon name="inbox" size={28} />
                    <strong>{common.noRecords}</strong>
                    <span>There are no matching purchase orders.</span>
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={7} className={styles.emptyState}>Loading purchase orders...</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.pagination}>
          <span>
            Showing {filteredOrders.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}
            {'â€“'}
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
              <h2>{selectedOrder.poNo}</h2>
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
            <div><span>Items</span><strong>Not included in list response</strong></div>
            <div><span>Total amount</span><strong>{formatCurrency(selectedOrder.amount)}</strong></div>
            <div><span>Status</span><Badge tone={statusTone[selectedOrder.status]}>{selectedOrder.status}</Badge></div>
          </div>
        </Card>
      )}
    </main>
  );
}
