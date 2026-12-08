/**
 * The reports users can open, export and schedule (S-11.1 Reports hub). One place, so the hub,
 * the export dialog and the schedule editor always list the same reports.
 */
import type { IconName } from '@/shared/components/ui/Icon';
import { can, canOpenPath, type PermissionSet } from '@/shared/lib/auth/permissions';

/** Data the browser can turn into a CSV right now (other reports are produced by the server). */
export type ExportSource = 'invoices' | 'permits' | 'expiry';

export interface ReportDef {
  id: string;
  href: string;
  requirement: string;
  icon: IconName;
  source?: ExportSource;
  /** Extra rule on top of opening the page (e.g. margins are confidential). */
  visible?: (permissions: PermissionSet | undefined, role: string | undefined) => boolean;
}

export const REPORTS: ReportDef[] = [
  {
    id: 'permit-utilization',
    href: '/reports/permit-utilization',
    requirement: 'FR-50',
    icon: 'file',
    source: 'permits',
  },
  { id: 'expiry', href: '/licence-permit/expiry-alerts', requirement: 'FR-07', icon: 'calendar', source: 'expiry' },
  { id: 'felling-production', href: '/reports/felling-production', requirement: 'FR-51', icon: 'tree' },
  { id: 'inventory-ageing', href: '/reports/inventory-ageing', requirement: 'FR-52', icon: 'box' },
  {
    id: 'sales-receivables',
    href: '/reports/sales-receivables',
    requirement: 'FR-53',
    icon: 'cart',
    source: 'invoices',
  },
  {
    id: 'profitability',
    href: '/finance/profitability',
    requirement: 'FR-49',
    icon: 'wallet',
    visible: (p, role) =>
      can(p, 'invoices-payments', 'C') ||
      can(p, 'invoices-payments', 'A') ||
      can(p, 'customers-sales', 'A') ||
      role === 'AUDITOR',
  },
  { id: 'traceability-audit', href: '/reports/traceability-audit', requirement: 'FR-54', icon: 'shield' },
];

export function reportsFor(permissions: PermissionSet | undefined, role: string | undefined): ReportDef[] {
  return REPORTS.filter((r) => canOpenPath(permissions, r.href) && (r.visible?.(permissions, role) ?? true));
}

export const reportById = (id: string) => REPORTS.find((r) => r.id === id);
