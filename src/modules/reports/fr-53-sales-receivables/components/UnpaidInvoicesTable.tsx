'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/components/ui/Button';
import type { UnpaidInvoiceRow, ViewState } from '../types/salesReport.types';
import styles from './UnpaidInvoicesTable.module.css';

const PAGE_SIZE = 6;
type InvoiceTab = 'ALL' | 'UNPAID' | 'OVERDUE' | 'PAID';

interface UnpaidInvoicesTableProps {
  invoices: UnpaidInvoiceRow[];
  viewState: ViewState;
  onOpenStatement: (customerCode: string) => void;
  onResetFilters: () => void;
  onRetry: () => void;
  onExportPdf?: () => void;
  onExportExcel?: () => void;
}

function parseDate(dateStr: string): number {
  const parsed = Date.parse(dateStr);
  return isNaN(parsed) ? 0 : parsed;
}

export function UnpaidInvoicesTable({
  invoices,
  viewState,
  onOpenStatement,
  onResetFilters,
  onRetry,
  onExportPdf,
  onExportExcel,
}: UnpaidInvoicesTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedTab, setSelectedTab] = useState<InvoiceTab>('UNPAID');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState('ALL');

  // Applied filter state (updated on Apply or Reset)
  const [appliedFilters, setAppliedFilters] = useState({
    dateFrom: '',
    dateTo: '',
    species: 'ALL',
  });

  const [prevFilterKey, setPrevFilterKey] = useState('');

  // Handle Apply button
  const handleApply = () => {
    setAppliedFilters({
      dateFrom,
      dateTo,
      species: selectedSpecies,
    });
  };

  // Handle Reset button
  const handleReset = () => {
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setSelectedSpecies('ALL');
    setSelectedTab('ALL');
    setAppliedFilters({
      dateFrom: '',
      dateTo: '',
      species: 'ALL',
    });
    onResetFilters();
  };

  // Filter invoices based on date range & species first (pool of matching invoices)
  const scopedInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Species filter
      if (appliedFilters.species !== 'ALL') {
        if (!inv.species || inv.species.toLowerCase() !== appliedFilters.species.toLowerCase()) {
          return false;
        }
      }

      // Date from filter
      if (appliedFilters.dateFrom) {
        const fromTime = new Date(appliedFilters.dateFrom).setHours(0, 0, 0, 0);
        if (parseDate(inv.invoiceDate) < fromTime) {
          return false;
        }
      }

      // Date to filter
      if (appliedFilters.dateTo) {
        const toTime = new Date(appliedFilters.dateTo).setHours(23, 59, 59, 999);
        if (parseDate(inv.invoiceDate) > toTime) {
          return false;
        }
      }

      return true;
    });
  }, [invoices, appliedFilters]);

  // Tab counts based on scoped invoices
  const counts = useMemo(() => {
    return {
      all: scopedInvoices.length,
      unpaid: scopedInvoices.filter((inv) => inv.balance > 0).length,
      overdue: scopedInvoices.filter((inv) => inv.status === 'Overdue').length,
      paid: scopedInvoices.filter((inv) => inv.status === 'Paid').length,
    };
  }, [scopedInvoices]);

  // Real-time filtered invoices based on tab + search query
  const filteredInvoices = useMemo(() => {
    return scopedInvoices.filter((inv) => {
      // 1. Status Tab filter
      if (selectedTab === 'UNPAID' && inv.balance <= 0) return false;
      if (selectedTab === 'OVERDUE' && inv.status !== 'Overdue') return false;
      if (selectedTab === 'PAID' && inv.status !== 'Paid') return false;

      // 2. Real-time Search query filter (customer name or invoice number)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesCustomer = inv.customerName.toLowerCase().includes(q);
        const matchesInvoice = inv.invoiceNo.toLowerCase().includes(q);
        if (!matchesCustomer && !matchesInvoice) return false;
      }

      return true;
    });
  }, [scopedInvoices, selectedTab, searchQuery]);

  // Reset to first page when filters change
  const currentFilterKey = `${selectedTab}-${searchQuery}-${appliedFilters.species}-${appliedFilters.dateFrom}-${appliedFilters.dateTo}-${invoices.length}`;
  if (currentFilterKey !== prevFilterKey) {
    setPrevFilterKey(currentFilterKey);
    setCurrentPage(1);
  }

  const totalPages = Math.ceil(filteredInvoices.length / PAGE_SIZE) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageInvoices = filteredInvoices.slice(startIndex, startIndex + PAGE_SIZE);

  // Dynamic table title based on active tab
  const getTableTitle = () => {
    switch (selectedTab) {
      case 'ALL':
        return 'Invoices & Receivables (All)';
      case 'OVERDUE':
        return 'Overdue Invoices';
      case 'PAID':
        return 'Paid Invoices (Settled)';
      case 'UNPAID':
      default:
        return 'Receivables (unpaid invoices)';
    }
  };

  const handleExportPdfInternal = () => {
    if (onExportPdf) {
      onExportPdf();
    } else {
      window.print();
    }
  };

  const handleExportExcelInternal = () => {
    if (onExportExcel) {
      onExportExcel();
      return;
    }
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Invoice,Customer,Species,Invoice Date,Due Date,Amount,Paid,Balance,Days Overdue,Status\n' +
      filteredInvoices
        .map(
          (inv) =>
            `"${inv.invoiceNo}","${inv.customerName}","${inv.species || ''}","${inv.invoiceDate}","${inv.dueDate}",${inv.amount},${inv.paid},${inv.balance},"${inv.daysOverdue ?? ''}","${inv.status}"`
        )
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `receivables_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (viewState === 'loading') {
    return (
      <div className={styles.card}>
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--tt-text-muted)' }}>
          Loading unpaid invoices &amp; receivables ledger...
        </div>
      </div>
    );
  }

  if (viewState === 'error') {
    return (
      <div className={styles.card}>
        <div style={{ padding: '3rem', textAlign: 'center' }}>
          <p style={{ fontWeight: 700, color: 'var(--tt-danger-700)', marginBottom: '0.5rem' }}>
            Sales or payment data could not be loaded.
          </p>
          <p style={{ fontSize: '0.8125rem', color: 'var(--tt-text-muted)', marginBottom: '1rem' }}>
            Check your connection and try again.
          </p>
          <button
            type="button"
            className={styles.statementBtn}
            onClick={onRetry}
            style={{ background: '#333333', color: '#ffffff' }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const pageInvoiced = pageInvoices.reduce((sum, inv) => sum + inv.amount, 0);
  const pagePaid = pageInvoices.reduce((sum, inv) => sum + inv.paid, 0);
  const pageBalance = pageInvoices.reduce((sum, inv) => sum + inv.balance, 0);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    appliedFilters.species !== 'ALL' ||
    Boolean(appliedFilters.dateFrom) ||
    Boolean(appliedFilters.dateTo);

  return (
    <div className={styles.card}>
      {/* 1. Table Header: Dynamic Title, Live Count, and Export Actions */}
      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <h3 className={styles.title}>{getTableTitle()}</h3>
          <span className={styles.count}>
            {filteredInvoices.length > PAGE_SIZE
              ? `${pageInvoices.length} invoices on page (${filteredInvoices.length} total)`
              : `${filteredInvoices.length} invoices on page`}
          </span>
        </div>

        <div className={styles.exportGroup}>
          <Button variant="secondary" size="md" onClick={handleExportPdfInternal}>
            Export PDF
          </Button>
          <Button variant="secondary" size="md" onClick={handleExportExcelInternal}>
            Export Excel
          </Button>
        </div>
      </div>

      {/* 2. Self-Contained Filters Toolbar: Search, Date from, Date to, Species, Apply, Reset */}
      <div className={styles.toolbarRow}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden="true">🔍</span>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Customer or invoice no."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search invoice or customer"
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              ✕
            </button>
          )}
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="table-date-from">
            Date from
          </label>
          <input
            id="table-date-from"
            type="date"
            className={styles.filterInput}
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="table-date-to">
            Date to
          </label>
          <input
            id="table-date-to"
            type="date"
            className={styles.filterInput}
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>

        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="table-species">
            Species
          </label>
          <select
            id="table-species"
            className={styles.filterSelect}
            value={selectedSpecies}
            onChange={(e) => setSelectedSpecies(e.target.value)}
          >
            <option value="ALL">All species</option>
            <option value="Teak">Teak</option>
            <option value="Mahogany">Mahogany</option>
            <option value="Jak">Jak</option>
          </select>
        </div>

        <div className={styles.filterActions}>
          <Button type="button" variant="primary" size="md" onClick={handleApply}>
            Apply
          </Button>
          <Button type="button" variant="secondary" size="md" onClick={handleReset}>
            Reset
          </Button>
        </div>
      </div>

      {/* 3. Integrated Status Tabs: All, Unpaid, Overdue, Paid */}
      <div className={styles.tabsRow}>
        <div className={styles.tabsList}>
          <button
            type="button"
            className={`${styles.tabBtn} ${selectedTab === 'ALL' ? styles.tabBtnActive : ''}`}
            onClick={() => setSelectedTab('ALL')}
          >
            All <span className={styles.tabPill}>{counts.all}</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${selectedTab === 'UNPAID' ? styles.tabBtnActive : ''}`}
            onClick={() => setSelectedTab('UNPAID')}
          >
            Unpaid <span className={styles.tabPill}>{counts.unpaid}</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${selectedTab === 'OVERDUE' ? styles.tabBtnActive : ''}`}
            onClick={() => setSelectedTab('OVERDUE')}
          >
            Overdue <span className={styles.tabPill}>{counts.overdue}</span>
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${selectedTab === 'PAID' ? styles.tabBtnActive : ''}`}
            onClick={() => setSelectedTab('PAID')}
          >
            Paid <span className={styles.tabPill}>{counts.paid}</span>
          </button>
        </div>

        {hasActiveFilters && (
          <div className={styles.activeFilterChips}>
            {searchQuery && (
              <span className={styles.chip}>Search: &quot;{searchQuery}&quot;</span>
            )}
            {appliedFilters.species !== 'ALL' && (
              <span className={styles.chip}>Species: {appliedFilters.species}</span>
            )}
            {appliedFilters.dateFrom && (
              <span className={styles.chip}>From: {appliedFilters.dateFrom}</span>
            )}
            {appliedFilters.dateTo && (
              <span className={styles.chip}>To: {appliedFilters.dateTo}</span>
            )}
            <span className={styles.resultsBadge}>
              {filteredInvoices.length} found
            </span>
          </div>
        )}
      </div>

      {/* 4. Table Data or Friendly Empty State */}
      {filteredInvoices.length === 0 ? (
        <div style={{ padding: '3.5rem', textAlign: 'center' }}>
          <p style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--tt-text-primary)', marginBottom: '0.25rem' }}>
            No invoices match your filter
          </p>
          <p style={{ fontSize: '0.8125rem', color: 'var(--tt-text-muted)', marginBottom: '1rem' }}>
            Try adjusting your date range, species, or clear the search query.
          </p>
          <button
            type="button"
            className={styles.statementBtn}
            onClick={handleReset}
            style={{ fontWeight: 600 }}
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th className={styles.th}>Customer</th>
                  <th className={styles.th}>Invoice</th>
                  <th className={styles.th}>Invoice date</th>
                  <th className={styles.th}>Due date</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Amount (Rs.)</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Paid (Rs.)</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Balance (Rs.)</th>
                  <th className={`${styles.th} ${styles.thRight}`}>Days overdue</th>
                  <th className={styles.th}>Status</th>
                  <th className={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageInvoices.map((inv) => (
                  <tr key={inv.id} className={styles.tr}>
                    {/* Customer with link to [customerId] */}
                    <td className={styles.td}>
                      <Link
                        href={`/reports/sales-receivables/${inv.customerCode}`}
                        className={styles.customerLink}
                        title={`View full customer details for ${inv.customerName}`}
                      >
                        {inv.customerName}
                      </Link>
                    </td>

                    {/* Invoice No */}
                    <td className={styles.td} style={{ fontFamily: 'var(--font-mono)' }}>
                      {inv.invoiceNo}
                    </td>

                    {/* Dates */}
                    <td className={styles.td}>{inv.invoiceDate}</td>
                    <td className={styles.td}>{inv.dueDate}</td>

                    {/* Amounts */}
                    <td className={`${styles.td} ${styles.tdRight}`}>{inv.amount.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`}>{inv.paid.toLocaleString()}</td>
                    <td className={`${styles.td} ${styles.tdRight}`} style={{ fontWeight: 600 }}>
                      {inv.balance.toLocaleString()}
                    </td>

                    {/* Days Overdue */}
                    <td className={`${styles.td} ${styles.tdRight}`}>
                      {inv.daysOverdue !== null ? inv.daysOverdue : '—'}
                    </td>

                    {/* Status Badge */}
                    <td className={styles.td}>
                      {inv.status === 'Overdue' && (
                        <span className={`${styles.badge} ${styles.badgeOverdue}`}>Overdue</span>
                      )}
                      {inv.status === 'Partly paid' && (
                        <span className={`${styles.badge} ${styles.badgePartlyPaid}`}>Partly paid</span>
                      )}
                      {inv.status === 'Unpaid' && (
                        <span className={`${styles.badge} ${styles.badgeUnpaid}`}>Unpaid</span>
                      )}
                      {inv.status === 'Paid' && (
                        <span className={`${styles.badge} ${styles.badgePaid}`}>Paid</span>
                      )}
                    </td>

                    {/* Actions: Statement modal and direct Customer details link */}
                    <td className={styles.td}>
                      <div className={styles.actionCell}>
                        <button
                          type="button"
                          className={styles.statementBtn}
                          onClick={() => onOpenStatement(inv.customerCode)}
                          title="Open Customer Statement"
                        >
                          Statement
                        </button>
                        <Link
                          href={`/reports/sales-receivables/${inv.customerCode}`}
                          className={styles.detailsBtn}
                          title="Direct link to full Customer Details"
                        >
                          Details →
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 5. Footer Row: Dynamic Page Totals and Interactive Pagination */}
          <div className={styles.footerRow}>
            <div className={styles.pageTotals}>
              <span>Invoiced (page): <strong>{pageInvoiced.toLocaleString()}</strong></span>
              <span>Paid (page): <strong>{pagePaid.toLocaleString()}</strong></span>
              <span>Balance (page): <strong>{pageBalance.toLocaleString()}</strong></span>
            </div>

            <div className={styles.pagination}>
              <button
                type="button"
                className={styles.pageBtn}
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  className={`${styles.pageBtn} ${pageNum === safePage ? styles.pageBtnActive : ''}`}
                  onClick={() => setCurrentPage(pageNum)}
                  aria-current={pageNum === safePage ? 'page' : undefined}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className={styles.pageBtn}
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
