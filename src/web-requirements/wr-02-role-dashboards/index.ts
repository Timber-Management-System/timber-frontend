/** WR-02 Role-based dashboard on login (S-01.4, S-13.1–13.5, S-17.1–17.6). */
export { RoleDashboard } from './components/RoleDashboard';
export type { Dashboard, Widget, Kpi } from './types/dashboard.types';
/** Live counts for the sidebar menu (e.g. Approval queue), from the finished modules. */
export { getLiveMenuCounts } from './api/live-modules';
