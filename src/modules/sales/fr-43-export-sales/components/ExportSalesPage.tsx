
// 'use client';

// /**
//  * FR-43 Export Sales - main screen.
//  *
//  * Shows a list of export sale orders with:
//  *  - KPI summary strip (total orders, dispatched, pending docs, total value)
//  *  - BR-12 warning: orders missing export documents cannot be dispatched
//  *  - Search + status filter toolbar
//  *  - Orders table with document status badge per row
//  *
//  */
// import { useMemo, useState } from 'react';

// import { Button } from '@/shared/components/ui/Button';
// import { Icon } from '@/shared/components/ui/Icon';

// import { useExportSales } from '../hooks/useExportSales';
// import type {
//   DocumentStatus,
//   ExportOrderStatus,
//   ExportSaleCreateInput,
//   ExportSaleItem,
// } from '../types/export-sales.types';

// import styles from './ExportSalesPage.module.css';
// import { NewExportOrderModal } from './NewExportOrderModal';
// /* ── Label maps ─────────────────────────────────────────────── */
// const ORDER_STATUS_LABEL: Record<ExportOrderStatus, string> = {
//   DRAFT: 'Draft',
//   PENDING_DOCS: 'Pending docs',
//   DOCS_READY: 'Docs ready',
//   DISPATCHED: 'Dispatched',
//   DELIVERED: 'Delivered',
//   CANCELLED: 'Cancelled',
// };

// const ORDER_STATUS_CLASS: Record<ExportOrderStatus, string> = {
//   DRAFT: styles.statusDraft,
//   PENDING_DOCS: styles.statusPendingDoc,
//   DOCS_READY: styles.statusDocsReady,
//   DISPATCHED: styles.statusDispatched,
//   DELIVERED: styles.statusDelivered,
//   CANCELLED: styles.statusCancelled,
// };

// const DOC_STATUS_LABEL: Record<DocumentStatus, string> = {
//   MISSING: 'Missing',
//   PENDING: 'Pending',
//   APPROVED: 'Approved',
// };

// const DOC_STATUS_CLASS: Record<DocumentStatus, string> = {
//   MISSING: styles.docMissing,
//   PENDING: styles.docPending,
//   APPROVED: styles.docApproved,
// };

// /* ── Helpers ─────────────────────────────────────────────────── */
// function formatLkr(value: number): string {
//   return `LKR ${value.toLocaleString('en-LK')}`;
// }

// function formatDate(iso: string | null): string {
//   if (!iso) return '—';
//   return new Date(iso).toLocaleDateString('en-GB', {
//     day: '2-digit',
//     month: 'short',
//     year: 'numeric',
//   });
// }

// /* ── Summary KPI card ────────────────────────────────────────── */
// function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
//   return (
//     <div className={styles.statCard}>
//       <p className={styles.statLabel}>{label}</p>
//       <p className={styles.statValue}>{value}</p>
//       {sub && <p className={styles.statSub}>{sub}</p>}
//     </div>
//   );
// }

// /* ── Main component ──────────────────────────────────────────── */
// export function ExportSalesPage() {
//   const { items, loading, error, createOrder, submitting, submitError } = useExportSales();

//   const [isCreating, setIsCreating] = useState(false);
//   const [search, setSearch] = useState('');
//   const [statusFilter, setStatusFilter] = useState<ExportOrderStatus | 'ALL'>('ALL');

//   /* Filtered list */
//   const filtered = useMemo(() => {
//     const q = search.trim().toLowerCase();
//     return items.filter((item: ExportSaleItem) => {
//       const matchSearch =
//         !q ||
//         item.reference.toLowerCase().includes(q) ||
//         item.customerName.toLowerCase().includes(q) ||
//         item.destinationCountry.toLowerCase().includes(q);
//       const matchStatus = statusFilter === 'ALL' || item.orderStatus === statusFilter;
//       return matchSearch && matchStatus;
//     });
//   }, [items, search, statusFilter]);

//   async function handleCreateOrder(input: ExportSaleCreateInput) {
//     await createOrder(input);
//     setIsCreating(false);
//   }

//   /* Early return MUST stay after all hooks */
  

//   /* Derived stats */
//   const totalOrders = items.length;
//   const dispatched = items.filter((i) => i.orderStatus === 'DISPATCHED' || i.orderStatus === 'DELIVERED').length;
//   const pendingDocs = items.filter((i) => i.documentStatus !== 'APPROVED').length;
//   const totalValue = items.reduce((sum, i) => sum + i.totalValueLkr, 0);

//   /* BR-12: orders ready to dispatch but missing approved documents */
//   const docWarningCount = items.filter(
//     (i) => (i.orderStatus === 'DOCS_READY' || i.orderStatus === 'DRAFT') && i.documentStatus !== 'APPROVED',
//   ).length;
//   const nextReference = `EXP-${String(items.length + 1).padStart(3, '0')}`;

//   return (
//     <section className={styles.page} aria-labelledby="export-sales-title">
//       {/* ── Header ── */}
//       <header className={styles.head}>
//         <div className={styles.headText}>
//           <h1 id="export-sales-title" className={styles.title}>
//             Export Sales {/* TODO:i18n exportSales.title */}
//           </h1>
//         </div>
//         <Button leftIcon={<Icon name="plus" />} onClick={() => setIsCreating(true)}>
//           New export order {/* TODO:i18n exportSales.newOrder */}
//         </Button>
//       </header>

//       {/* ── KPI strip ── */}
//       <div className={styles.stats} aria-label="Summary">
//         <StatCard label="Total orders" /* TODO:i18n */ value={totalOrders} />
//         <StatCard label="Dispatched / Delivered" /* TODO:i18n */ value={dispatched} />
//         <StatCard label="Docs pending" /* TODO:i18n */ value={pendingDocs} sub="BR-12: required before dispatch" />
//         <StatCard label="Total value" /* TODO:i18n */ value={formatLkr(totalValue)} />
//       </div>

//       {/* ── BR-12 warning banner ── */}
//       {docWarningCount > 0 && (
//         <div className={styles.docWarning} role="alert">
//           <Icon name="warning" size={16} />
//           {docWarningCount} order{docWarningCount > 1 ? 's' : ''} cannot be dispatched - export documents are missing or
//           not yet approved. {/* TODO:i18n */}
//         </div>
//       )}

//       {/* ── Toolbar ── */}
//       <div className={styles.toolbar}>
//         <div className={styles.searchWrap}>
//           <span className={styles.searchIcon} aria-hidden="true">
//             <Icon name="search" size={15} />
//           </span>
//           <input
//             type="search"
//             className={styles.searchInput}
//             placeholder="Search by reference, customer or country…" /* TODO:i18n */
//             value={search}
//             onChange={(e) => setSearch(e.target.value)}
//             aria-label="Search export orders"
//           />
//         </div>

//         <select
//           className={styles.filterSelect}
//           value={statusFilter}
//           onChange={(e) => setStatusFilter(e.target.value as ExportOrderStatus | 'ALL')}
//           aria-label="Filter by order status"
//         >
//           <option value="ALL">All statuses</option> {/* TODO:i18n */}
//           {(Object.keys(ORDER_STATUS_LABEL) as ExportOrderStatus[]).map((s) => (
//             <option key={s} value={s}>
//               {ORDER_STATUS_LABEL[s]}
//             </option>
//           ))}
//         </select>

//         <Button variant="secondary" leftIcon={<Icon name="arrowUpRight" />}>
//           Export CSV {/* TODO:i18n */}
//         </Button>
//       </div>

//       {/* ── Table card ── */}
//       <div className={styles.card}>
//         {loading && <p className={`${styles.empty} ${styles.muted}`}>Loading…</p>}

//         {Boolean(error) && (
//           <p role="alert" className={styles.errorMsg}>
//             Could not load export orders. Please try again.{/* TODO:i18n */}
//           </p>
//         )}

//         {!loading && !error && filtered.length === 0 && <p className={styles.empty}>No export orders found.</p>}

//         {!loading && !error && filtered.length > 0 && (
//           <table className={styles.table}>
//             <thead>
//               <tr>
//                 {/* TODO:i18n */}
//                 <th scope="col">Reference</th>
//                 <th scope="col">Customer</th>
//                 <th scope="col">Destination</th>
//                 <th scope="col" className={styles.hideOnMobile}>
//                   Volume (m³)
//                 </th>
//                 <th scope="col" className={styles.hideOnMobile}>
//                   Value (LKR)
//                 </th>
//                 <th scope="col">Order status</th>
//                 <th scope="col">Documents</th>
//                 <th scope="col" className={styles.hideOnMobile}>
//                   Order date
//                 </th>
//                 <th scope="col" className={styles.hideOnMobile}>
//                   Dispatch date
//                 </th>
//               </tr>
//             </thead>
//             <tbody>
//               {filtered.map((item) => (
//                 <tr key={item.id}>
//                   <td className={styles.ref}>{item.reference}</td>
//                   <td>{item.customerName}</td>
//                   <td>
//                     <span className={styles.country}>
//                       <Icon name="arrowUpRight" size={14} />
//                       {item.destinationCountry}
//                     </span>
//                   </td>
//                   <td className={`${styles.numeric} ${styles.hideOnMobile}`}>{item.volumeM3.toFixed(2)}</td>
//                   <td className={`${styles.numeric} ${styles.hideOnMobile}`}>
//                     {item.totalValueLkr.toLocaleString('en-LK')}
//                   </td>
//                   <td>
//                     <span className={`${styles.badge} ${ORDER_STATUS_CLASS[item.orderStatus]}`}>
//                       {ORDER_STATUS_LABEL[item.orderStatus]}
//                     </span>
//                   </td>
//                   <td>
//                     {/* BR-12: highlight missing/pending documents */}
//                     <span
//                       className={`${styles.badge} ${DOC_STATUS_CLASS[item.documentStatus]}`}
//                       title={
//                         item.documentStatus !== 'APPROVED'
//                           ? 'BR-12: export documents required before dispatch'
//                           : undefined
//                       }
//                     >
//                       {DOC_STATUS_LABEL[item.documentStatus]}
//                     </span>
//                   </td>
//                   <td className={styles.hideOnMobile}>{formatDate(item.orderDate)}</td>
//                   <td className={styles.hideOnMobile}>{formatDate(item.dispatchDate)}</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         )}
//       </div>
//       {isCreating && (
//      <NewExportOrderModal
//        nextReference={nextReference}
//        submitting={submitting}
//        submitError={submitError}
//        onSubmit={handleCreateOrder}
//        onClose={() => setIsCreating(false)}
//      />
//    )}
//     </section>
//   );
// }


'use client';

/**
 * FR-43 Export Sales - standard list page with popups.
 *
 *   New export order -> ExportSaleFormDialog
 *   Reference / ••• > View -> ExportSaleDetailsDialog
 *   ••• > Edit -> ExportSaleFormDialog (draft or pending docs only)
 *   ••• > Approve / Reject -> ConfirmDialog (BR-12 doc approval / BR-09 cancel with reason)
 */
import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideExportSale } from '../api/export-sales.api';
import { useExportSales } from '../hooks/useExportSales';
import type {
  ExportOrderStatus,
  ExportSaleDecision,
  ExportSaleItem,
} from '../types/export-sales.types';

import { ExportSaleDetailsDialog } from './ExportSaleDetailsDialog';
import { ExportSaleFormDialog } from './ExportSaleFormDialog';
import styles from './ExportSalesPage.module.css';
import {
  DOC_STATUS_TONE,
  ORDER_STATUS_TONE,
  docStatusKey,
  isDecidable,
  isEditable,
  orderStatusKey,
} from './status';

const AREA: Area = 'customers-sales';

const ALL_STATUSES: ExportOrderStatus[] = [
  'DRAFT',
  'PENDING_DOCS',
  'DOCS_READY',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
];

type Popup =
  | { kind: 'create' }
  | { kind: 'view'; item: ExportSaleItem }
  | { kind: 'edit'; item: ExportSaleItem }
  | { kind: 'approve'; item: ExportSaleItem }
  | { kind: 'reject'; item: ExportSaleItem }
  | null;

function formatLkr(value: number): string {
  return `LKR ${value.toLocaleString('en-LK')}`;
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className={styles.statCard}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statValue}>{value}</p>
      {sub && <p className={styles.statSub}>{sub}</p>}
    </div>
  );
}

export function ExportSalesPage() {
  const t = useT();
  const locale = useLocale();
  const { items, loading, error, replace } = useExportSales();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');

  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExportOrderStatus | 'ALL'>('ALL');

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  const saved = (item: ExportSaleItem, text: string) => {
    replace(item);
    setMessage(text);
  };

  async function decide(item: ExportSaleItem, decision: ExportSaleDecision, reason: string) {
    const updated = await decideExportSale(item.id, decision, reason);
    saved(
      updated,
      t(decision === 'APPROVED' ? 'exportSales.approvedMsg' : 'exportSales.rejectedMsg', {
        ref: item.reference,
      }),
    );
  }

  function actionsFor(item: ExportSaleItem): RowMenuItem[] {
    const decidable = isDecidable(item.orderStatus);
    const actions: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => open({ kind: 'view', item }) },
    ];
    if (canEdit && isEditable(item.orderStatus)) {
      actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => open({ kind: 'edit', item }) });
    }
    if (canApprove && decidable) {
      actions.push(
        { label: t('common.approve'), icon: 'check', onSelect: () => open({ kind: 'approve', item }) },
        {
          label: t('common.reject'),
          icon: 'blocked',
          danger: true,
          onSelect: () => open({ kind: 'reject', item }),
        },
      );
    }
    return actions;
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.destinationCountry.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || item.orderStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [items, search, statusFilter]);

  const totalOrders = items.length;
  const dispatched = items.filter(
    (i) => i.orderStatus === 'DISPATCHED' || i.orderStatus === 'DELIVERED',
  ).length;
  const pendingDocs = items.filter(
    (i) => i.orderStatus !== 'CANCELLED' && i.documentStatus !== 'APPROVED',
  ).length;
  const totalValue = items.reduce((sum, i) => sum + (i.totalValueLkr ?? 0), 0);

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('dashboard.home'), href: '/dashboard' }, { label: t('exportSales.title') }]}
        title={t('exportSales.title')}
        description={t('exportSales.description')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
              {t('exportSales.new')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {/* KPI summary strip */}
      <div className={styles.stats} aria-label={t('exportSales.statsLabel')}>
        <StatCard label={t('exportSales.stat.totalOrders')} value={totalOrders} />
        <StatCard label={t('exportSales.stat.dispatched')} value={dispatched} />
        <StatCard
          label={t('exportSales.stat.pendingDocs')}
          value={pendingDocs}
          sub={t('exportSales.stat.br12Sub')}
        />
        <StatCard label={t('exportSales.stat.totalValue')} value={formatLkr(totalValue)} />
      </div>

      {/* BR-12 export compliance banner */}
      {pendingDocs > 0 && (
        <div className={styles.banner}>
          <Callout tone="warn">{t('exportSales.br12Banner', { count: pendingDocs })}</Callout>
        </div>
      )}

      {/* Search + status filter toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name="search" size={15} />
          </span>
          <input
            type="search"
            className={styles.searchInput}
            placeholder={t('exportSales.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('exportSales.searchAria')}
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ExportOrderStatus | 'ALL')}
          aria-label={t('exportSales.filterAria')}
        >
          <option value="ALL">{t('exportSales.allStatuses')}</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(orderStatusKey(status))}
            </option>
          ))}
        </select>
      </div>

      {/* Orders table card */}
      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('common.loading')}</p>}
        {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
        {!loading && !error && filtered.length === 0 && <p className={styles.muted}>{t('common.noRecords')}</p>}
        {!loading && !error && filtered.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('exportSales.field.reference')}</th>
                  <th scope="col">{t('exportSales.field.customerName')}</th>
                  <th scope="col">{t('exportSales.field.destinationCountry')}</th>
                  <th scope="col" className={styles.num}>
                    {t('exportSales.field.volumeM3')}
                  </th>
                  <th scope="col" className={styles.num}>
                    {t('exportSales.field.totalValueLkr')}
                  </th>
                  <th scope="col">{t('exportSales.field.orderStatus')}</th>
                  <th scope="col">{t('exportSales.field.documentStatus')}</th>
                  <th scope="col">{t('exportSales.field.orderDate')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button
                        type="button"
                        className={styles.ref}
                        onClick={() => open({ kind: 'view', item })}
                      >
                        {item.reference}
                      </button>
                    </td>
                    <td>{item.customerName}</td>
                    <td>{item.destinationCountry || '—'}</td>
                    <td className={styles.num}>
                      {item.volumeM3 !== undefined ? item.volumeM3.toFixed(2) : '—'}
                    </td>
                    <td className={styles.num}>
                      {item.totalValueLkr !== undefined ? item.totalValueLkr.toLocaleString('en-LK') : '—'}
                    </td>
                    <td>
                      <Badge tone={ORDER_STATUS_TONE[item.orderStatus]}>
                        {t(orderStatusKey(item.orderStatus))}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={DOC_STATUS_TONE[item.documentStatus]}>
                        {t(docStatusKey(item.documentStatus))}
                      </Badge>
                    </td>
                    <td>{item.orderDate ? formatDate(item.orderDate, locale) : '—'}</td>
                    <td className={styles.actions}>
                      <RowMenu
                        label={t('common.moreActions', { name: item.reference })}
                        items={actionsFor(item)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Popups: rendered only while open so state always starts fresh */}
      {(popup?.kind === 'create' || popup?.kind === 'edit') && (
        <ExportSaleFormDialog
          item={popup.kind === 'edit' ? popup.item : undefined}
          onClose={close}
          onSaved={(item, { created, draft }) =>
            saved(
              item,
              t(draft ? 'exportSales.draftMsg' : created ? 'exportSales.createdMsg' : 'exportSales.updatedMsg', {
                ref: item.reference,
              }),
            )
          }
        />
      )}

      {popup?.kind === 'view' && (
        <ExportSaleDetailsDialog
          item={popup.item}
          onClose={close}
          onEdit={canEdit ? () => open({ kind: 'edit', item: popup.item }) : undefined}
          onApprove={canApprove ? () => open({ kind: 'approve', item: popup.item }) : undefined}
          onReject={canApprove ? () => open({ kind: 'reject', item: popup.item }) : undefined}
        />
      )}

      {popup?.kind === 'approve' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('exportSales.approveTitle', { ref: popup.item.reference })}
          description={t('exportSales.approveText')}
          confirmLabel={t('common.approve')}
          reason={{
            label: t('exportSales.field.decisionReason'),
            hint: t('exportSales.reasonOptional'),
          }}
          onConfirm={(reason) => decide(popup.item, 'APPROVED', reason)}
        />
      )}

      {popup?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('exportSales.rejectTitle', { ref: popup.item.reference })}
          description={t('exportSales.rejectText')}
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => decide(popup.item, 'REJECTED', reason)}
        />
      )}
    </div>
  );
}