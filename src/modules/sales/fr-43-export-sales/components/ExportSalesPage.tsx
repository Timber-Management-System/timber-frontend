
'use client';

/**
 * FR-43 Export Sales - main screen.
 *
 * Shows a list of export sale orders with:
 *  - KPI summary strip (total orders, dispatched, pending docs, total value)
 *  - BR-12 warning: orders missing export documents cannot be dispatched
 *  - Search + status filter toolbar
 *  - Orders table with document status badge per row
 *
 */
import { useMemo, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { useExportSales } from '../hooks/useExportSales';
import type {
  DocumentStatus,
  ExportOrderStatus,
  ExportSaleCreateInput,
  ExportSaleItem,
} from '../types/export-sales.types';

import styles from './ExportSalesPage.module.css';
import { NewExportOrderModal } from './NewExportOrderModal';
/* ── Label maps ─────────────────────────────────────────────── */
const ORDER_STATUS_LABEL: Record<ExportOrderStatus, string> = {
  DRAFT: 'Draft',
  PENDING_DOCS: 'Pending docs',
  DOCS_READY: 'Docs ready',
  DISPATCHED: 'Dispatched',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

const ORDER_STATUS_CLASS: Record<ExportOrderStatus, string> = {
  DRAFT: styles.statusDraft,
  PENDING_DOCS: styles.statusPendingDoc,
  DOCS_READY: styles.statusDocsReady,
  DISPATCHED: styles.statusDispatched,
  DELIVERED: styles.statusDelivered,
  CANCELLED: styles.statusCancelled,
};

const DOC_STATUS_LABEL: Record<DocumentStatus, string> = {
  MISSING: 'Missing',
  PENDING: 'Pending',
  APPROVED: 'Approved',
};

const DOC_STATUS_CLASS: Record<DocumentStatus, string> = {
  MISSING: styles.docMissing,
  PENDING: styles.docPending,
  APPROVED: styles.docApproved,
};

/* ── Helpers ─────────────────────────────────────────────────── */
function formatLkr(value: number): string {
  return `LKR ${value.toLocaleString('en-LK')}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/* ── Summary KPI card ────────────────────────────────────────── */
function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className={styles.statCard}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statValue}>{value}</p>
      {sub && <p className={styles.statSub}>{sub}</p>}
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────── */
export function ExportSalesPage() {
  const { items, loading, error, createOrder, submitting, submitError } = useExportSales();

  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExportOrderStatus | 'ALL'>('ALL');

  /* Filtered list */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item: ExportSaleItem) => {
      const matchSearch =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.destinationCountry.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || item.orderStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [items, search, statusFilter]);

  async function handleCreateOrder(input: ExportSaleCreateInput) {
    await createOrder(input);
    setIsCreating(false);
  }

  /* Early return MUST stay after all hooks */
  

  /* Derived stats */
  const totalOrders = items.length;
  const dispatched = items.filter((i) => i.orderStatus === 'DISPATCHED' || i.orderStatus === 'DELIVERED').length;
  const pendingDocs = items.filter((i) => i.documentStatus !== 'APPROVED').length;
  const totalValue = items.reduce((sum, i) => sum + i.totalValueLkr, 0);

  /* BR-12: orders ready to dispatch but missing approved documents */
  const docWarningCount = items.filter(
    (i) => (i.orderStatus === 'DOCS_READY' || i.orderStatus === 'DRAFT') && i.documentStatus !== 'APPROVED',
  ).length;
  const nextReference = `EXP-${String(items.length + 1).padStart(3, '0')}`;

  return (
    <section className={styles.page} aria-labelledby="export-sales-title">
      {/* ── Header ── */}
      <header className={styles.head}>
        <div className={styles.headText}>
          <h1 id="export-sales-title" className={styles.title}>
            Export Sales {/* TODO:i18n exportSales.title */}
          </h1>
        </div>
        <Button leftIcon={<Icon name="plus" />} onClick={() => setIsCreating(true)}>
          New export order {/* TODO:i18n exportSales.newOrder */}
        </Button>
      </header>

      {/* ── KPI strip ── */}
      <div className={styles.stats} aria-label="Summary">
        <StatCard label="Total orders" /* TODO:i18n */ value={totalOrders} />
        <StatCard label="Dispatched / Delivered" /* TODO:i18n */ value={dispatched} />
        <StatCard label="Docs pending" /* TODO:i18n */ value={pendingDocs} sub="BR-12: required before dispatch" />
        <StatCard label="Total value" /* TODO:i18n */ value={formatLkr(totalValue)} />
      </div>

      {/* ── BR-12 warning banner ── */}
      {docWarningCount > 0 && (
        <div className={styles.docWarning} role="alert">
          <Icon name="warning" size={16} />
          {docWarningCount} order{docWarningCount > 1 ? 's' : ''} cannot be dispatched - export documents are missing or
          not yet approved. {/* TODO:i18n */}
        </div>
      )}

      {/* ── Toolbar ── */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name="search" size={15} />
          </span>
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search by reference, customer or country…" /* TODO:i18n */
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search export orders"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ExportOrderStatus | 'ALL')}
          aria-label="Filter by order status"
        >
          <option value="ALL">All statuses</option> {/* TODO:i18n */}
          {(Object.keys(ORDER_STATUS_LABEL) as ExportOrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABEL[s]}
            </option>
          ))}
        </select>

        <Button variant="secondary" leftIcon={<Icon name="arrowUpRight" />}>
          Export CSV {/* TODO:i18n */}
        </Button>
      </div>

      {/* ── Table card ── */}
      <div className={styles.card}>
        {loading && <p className={`${styles.empty} ${styles.muted}`}>Loading…</p>}

        {Boolean(error) && (
          <p role="alert" className={styles.errorMsg}>
            Could not load export orders. Please try again.{/* TODO:i18n */}
          </p>
        )}

        {!loading && !error && filtered.length === 0 && <p className={styles.empty}>No export orders found.</p>}

        {!loading && !error && filtered.length > 0 && (
          <table className={styles.table}>
            <thead>
              <tr>
                {/* TODO:i18n */}
                <th scope="col">Reference</th>
                <th scope="col">Customer</th>
                <th scope="col">Destination</th>
                <th scope="col" className={styles.hideOnMobile}>
                  Volume (m³)
                </th>
                <th scope="col" className={styles.hideOnMobile}>
                  Value (LKR)
                </th>
                <th scope="col">Order status</th>
                <th scope="col">Documents</th>
                <th scope="col" className={styles.hideOnMobile}>
                  Order date
                </th>
                <th scope="col" className={styles.hideOnMobile}>
                  Dispatch date
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className={styles.ref}>{item.reference}</td>
                  <td>{item.customerName}</td>
                  <td>
                    <span className={styles.country}>
                      <Icon name="arrowUpRight" size={14} />
                      {item.destinationCountry}
                    </span>
                  </td>
                  <td className={`${styles.numeric} ${styles.hideOnMobile}`}>{item.volumeM3.toFixed(2)}</td>
                  <td className={`${styles.numeric} ${styles.hideOnMobile}`}>
                    {item.totalValueLkr.toLocaleString('en-LK')}
                  </td>
                  <td>
                    <span className={`${styles.badge} ${ORDER_STATUS_CLASS[item.orderStatus]}`}>
                      {ORDER_STATUS_LABEL[item.orderStatus]}
                    </span>
                  </td>
                  <td>
                    {/* BR-12: highlight missing/pending documents */}
                    <span
                      className={`${styles.badge} ${DOC_STATUS_CLASS[item.documentStatus]}`}
                      title={
                        item.documentStatus !== 'APPROVED'
                          ? 'BR-12: export documents required before dispatch'
                          : undefined
                      }
                    >
                      {DOC_STATUS_LABEL[item.documentStatus]}
                    </span>
                  </td>
                  <td className={styles.hideOnMobile}>{formatDate(item.orderDate)}</td>
                  <td className={styles.hideOnMobile}>{formatDate(item.dispatchDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {isCreating && (
     <NewExportOrderModal
       nextReference={nextReference}
       submitting={submitting}
       submitError={submitError}
       onSubmit={handleCreateOrder}
       onClose={() => setIsCreating(false)}
     />
   )}
    </section>
  );
}
