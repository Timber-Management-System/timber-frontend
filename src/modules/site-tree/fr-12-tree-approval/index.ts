/** FR-12 · Tree approval – what the page and other modules import. */
export { ApprovalTable } from './components/ApprovalTable';
// Read-only access to the queue, used by the dashboards (WR-02) for the live "awaiting approval" count.
export { getTrees } from './api/trees';
export type { ApprovalStatus, Tree } from './types/tree';
