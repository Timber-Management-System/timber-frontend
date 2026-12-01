/**
 * Live figures for the dashboards, taken from the feature modules that already exist, so a number
 * on the dashboard always matches the page it links to (approve a tree → the count drops).
 *
 *   FR-12 Tree approval  → "Trees awaiting approval", the approval queue table, sidebar count
 *   FR-52 Inventory      → "Logs in yard", "Stock by species", "Stock ageing"
 *
 * Mock mode only: with the real backend, GET /dashboard already sends these numbers.
 * Modules are loaded with import() so they are not part of every page's first download.
 * To connect another module, add a `case` in `applyLiveModules` and read its public exports only.
 */
import { USE_MOCK_API } from '@/shared/lib/api-client';

import type { Cell, Dashboard, Kpi, Widget } from '../types/dashboard.types';

const TREE_APPROVAL_HREF = '/site-tree/tree-approval';
const badge = (text: string, tone: 'ok' | 'warn' | 'crit' | 'neutral'): Cell => ({ badge: text, tone });

async function pendingTrees() {
  const { getTrees } = await import('@/modules/site-tree/fr-12-tree-approval');
  return (await getTrees()).filter((t) => t.status === 'PENDING');
}

async function inventoryReport() {
  const { fetchInventoryReport, INITIAL_FILTERS } = await import('@/modules/reports/fr-52-inventory-ageing');
  return fetchInventoryReport(INITIAL_FILTERS);
}

/** Number shown on the sidebar menu, keyed by menu id (src/shared/config/navigation.ts). */
export async function getLiveMenuCounts(): Promise<Record<string, number>> {
  if (!USE_MOCK_API) return {};
  try {
    return { 'site.tree-approval': (await pendingTrees()).length };
  } catch {
    return {};
  }
}

const mapKpi = (d: Dashboard, label: string, change: (k: Kpi) => Kpi): Dashboard => ({
  ...d,
  kpis: d.kpis.map((k) => (k.label === label ? change(k) : k)),
});

/** Replace hand-typed numbers with the modules' own data. Falls back to the sample values on error. */
export async function applyLiveModules(dashboard: Dashboard): Promise<Dashboard> {
  if (!USE_MOCK_API) return dashboard;
  let d = dashboard;

  // ---- FR-12: tree approval queue ----
  const usesTrees =
    d.kpis.some((k) => k.href === TREE_APPROVAL_HREF) || d.widgets.some((w) => w.title === 'Approval queue');
  if (usesTrees) {
    try {
      const pending = await pendingTrees();
      const count = String(pending.length);
      const tone = pending.length > 0 ? ('warn' as const) : undefined;
      for (const label of ['Trees awaiting approval', 'Awaiting my approval']) {
        d = mapKpi(d, label, (k) => ({ ...k, value: count, tone: tone ?? (k.tone === 'warn' ? undefined : k.tone) }));
      }
      d = {
        ...d,
        widgets: d.widgets.map((w): Widget => {
          if (w.title !== 'Approval queue' || w.type !== 'table') return w;
          if (pending.length === 0) {
            return {
              type: 'list',
              title: w.title,
              span: w.span,
              items: [{ text: 'No trees are waiting for approval', tone: 'ok' }],
            };
          }
          return {
            ...w,
            rows: pending
              .slice(0, 5)
              .map((t) => [
                t.treeCode,
                t.species,
                `${t.volumeM3.toFixed(2)} m³`,
                t.permitId,
                badge('Pending', 'warn'),
                { link: 'Review', href: TREE_APPROVAL_HREF },
              ]),
          };
        }),
      };
    } catch {
      /* keep the sample values */
    }
  }

  // ---- FR-52: inventory & ageing ----
  const usesStock =
    d.kpis.some((k) => k.label === 'Logs in yard') ||
    d.widgets.some((w) => w.type === 'donut' && w.title === 'Stock by species');
  if (usesStock) {
    try {
      const report = await inventoryReport();
      d = mapKpi(d, 'Logs in yard', (k) => ({
        ...k,
        value: String(report.summary.rawLogsCount),
        hint: undefined,
        href: '/reports/inventory-ageing',
      }));
      d = {
        ...d,
        widgets: d.widgets.map((w): Widget =>
          w.type === 'donut' && w.title === 'Stock by species'
            ? { ...w, slices: report.stockGroupSummaries.map((g) => ({ label: g.groupKey, value: g.volumeM3 })) }
            : w,
        ),
      };
      // Yard & mill also see how old the stock is (before the Quick actions card).
      if (d.kpis.some((k) => k.label === 'Logs in yard')) {
        const ageing: Widget = {
          type: 'bars',
          title: 'Stock ageing (m³)',
          span: 'full',
          labels: report.ageingBuckets.map((b) => b.label),
          series: [{ name: 'Volume', values: report.ageingBuckets.map((b) => b.volumeM3) }],
        };
        const last = d.widgets.length - 1;
        d = { ...d, widgets: [...d.widgets.slice(0, last), ageing, ...d.widgets.slice(last)] };
      }
    } catch {
      /* keep the sample values */
    }
  }

  return d;
}
