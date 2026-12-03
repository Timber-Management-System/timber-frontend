/**
 * TEMPLATE – public exports of an FR module.
 *
 * Copy this whole folder into your FR folder (see docs/templates/fr-module/README.md), then rename
 * "AccountingExport" to your feature name. The page in src/app imports ONLY from this file:
 *
 *   // src/app/(app)/site-tree/tree-approval/page.tsx
 *   import { TreeApprovalPage } from '@/modules/site-tree/fr-12-tree-approval';
 *   export default function Page() {
 *     return <TreeApprovalPage />;
 *   }
 */
export { AccountingExportPage } from './components/AccountingExportPage';
export type { AccountingExportItem } from './types/accounting-export.types';
