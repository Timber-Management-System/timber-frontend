/**
 * FR-43 Export Sales – public exports.
 *
 * The page at src/app/(app)/sales/export-sales/page.tsx imports ONLY from here.
 * Nothing outside this module folder imports from sub-folders directly.
 */
export { ExportSalesPage } from './components/ExportSalesPage';
export type { ExportSaleItem, ExportOrderStatus, DocumentStatus } from './types/export-sales.types';

// /**
//  * FR-43 Export Sales - public exports.
//  *
//  * The route at src/app/(app)/sales/export-sales/page.tsx imports ONLY from here.
//  * Nothing outside this module folder imports from sub-folders directly.
//  */
// export { ExportSalesPage } from './components/ExportSalesPage';
// export type {
//   DocumentStatus,
//   ExportOrderStatus,
//   ExportSaleDecision,
//   ExportSaleItem,
// } from './types/export-sales.types';