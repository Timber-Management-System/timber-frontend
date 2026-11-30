'use client';

import { useSalesReport } from '../hooks/useSalesReport';
import { CustomerStatementModal } from './CustomerStatementModal';
import { ReceivablesAgeingSection } from './ReceivablesAgeingSection';
import { SalesByProductTable } from './SalesByProductTable';
import { SalesOverviewCards } from './SalesOverviewCards';
import { SalesReportHeader } from './SalesReportHeader';
import { SalesTrendAndTopCustomers } from './SalesTrendAndTopCustomers';
import { UnpaidInvoicesTable } from './UnpaidInvoicesTable';

export function SalesReceivablesPage() {
  const {
    viewState,
    kpis,
    topCustomers,
    trend,
    productSales,
    ageingBuckets,
    invoices,
    resetFilters,
    retry,
    isStatementOpen,
    statementData,
    openStatement,
    closeStatement,
  } = useSalesReport();

  const handleExportPdf = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Invoice,Customer,Species,Invoice Date,Due Date,Amount,Paid,Balance,Days Overdue,Status\n' +
      invoices
        .map(
          (inv) =>
            `"${inv.invoiceNo}","${inv.customerName}","${inv.species || ''}","${inv.invoiceDate}","${inv.dueDate}",${inv.amount},${inv.paid},${inv.balance},"${inv.daysOverdue ?? ''}","${inv.status}"`
        )
        .join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `sales_receivables_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* 1. Header with Breadcrumbs and Live Timestamp */}
      <SalesReportHeader />

      {/* 2. Sales Overview KPI Cards */}
      <SalesOverviewCards
        kpis={kpis}
        viewState={viewState}
        onExportPdf={handleExportPdf}
        onExportExcel={handleExportExcel}
      />

      {/* 3. Sales Trend (Chart) & Top Customers Leaderboard */}
      <SalesTrendAndTopCustomers
        trend={trend}
        topCustomers={topCustomers}
        isLoading={viewState === 'loading'}
        onSelectCustomer={(customerCode) => openStatement(customerCode)}
      />

      {/* 4. Sales by Product / Species Breakdown Table */}
      <SalesByProductTable
        products={productSales}
        isLoading={viewState === 'loading'}
      />

      {/* 5. Receivables Ageing 5-bucket Cards */}
      <ReceivablesAgeingSection
        buckets={ageingBuckets}
        isLoading={viewState === 'loading'}
      />

      {/* 6. Self-Contained Invoices & Receivables Management Table */}
      <UnpaidInvoicesTable
        invoices={invoices}
        viewState={viewState}
        onOpenStatement={(customerCode) => openStatement(customerCode)}
        onResetFilters={resetFilters}
        onRetry={retry}
        onExportPdf={handleExportPdf}
        onExportExcel={handleExportExcel}
      />

      {/* 7. Customer Statement Modal */}
      <CustomerStatementModal
        statement={statementData}
        isOpen={isStatementOpen}
        onClose={closeStatement}
      />
    </div>
  );
}
