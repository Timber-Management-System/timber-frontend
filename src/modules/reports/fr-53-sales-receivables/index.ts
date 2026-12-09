/** FR-53 Sales, receivables & customer report – public exports. */
export { SalesReceivablesPage } from './components/SalesReceivablesPage';
export { CustomerDetailPage } from './components/CustomerDetailPage';
export { loadSalesReport } from './api/salesReportApi';
export { ageingTotals, invoiceRows, monthlyTrend, salesBy, salesSummary } from './utils/report';
export type * from './types/salesReport.types';
