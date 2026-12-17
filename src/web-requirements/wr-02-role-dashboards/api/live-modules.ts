/**
 * Live figures for the dashboards, taken from the feature modules that already exist, so a number
 * on the dashboard always matches the page it links to (approve a tree → the count drops).
 *
 *   FR-12 Tree approval  → "Trees awaiting approval", the approval queue table, sidebar count
 *   FR-52 Inventory      → "Logs in yard", "Stock by species", "Stock ageing"
 *   FR-06 / FR-07        → compliance figures: active permits, quota used, expiring documents,
 *                          blocked attempts (links to the FR-06 blocked attempts register)
 *
 * Mock mode only: with the real backend, GET /dashboard already sends these numbers.
 * Modules are loaded with import() so they are not part of every page's first download.
 * To connect another module, add a `case` in `applyLiveModules` and read its public exports only.
 */
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday, diffDays } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';

import type { Cell, Dashboard, Kpi, Widget } from '../types/dashboard.types';

const TREE_APPROVAL_HREF = '/site-tree/tree-approval';
const BLOCKED_HREF = '/licence-permit/quota-tracking?view=blocked';
const EXPIRY_HREF = '/licence-permit/expiry-alerts';
const QUOTA_HREF = '/licence-permit/quota-tracking';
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

  // ---- FR-06 / FR-07: compliance (permits, quota, expiry, blocked attempts) ----
  const usesCompliance = d.kpis.some((k) => k.label.startsWith('Blocked attempts'));
  if (usesCompliance) {
    try {
      const [quota, expiry] = await Promise.all([
        import('@/modules/licence-permit/fr-06-quota-tracking'),
        import('@/modules/licence-permit/fr-07-expiry-alerts'),
      ]);
      const [permits, blocked, overview] = await Promise.all([
        quota.listQuotaPermits(),
        quota.listBlockedFellingAttempts(),
        expiry.loadExpiryOverview(),
      ]);
      const today = companyToday();
      const date = (iso: string) => formatDate(iso, 'en');
      const active = permits.filter((p) => p.status === 'ACTIVE' && p.validUntil >= today);
      const pct = (p: { allocatedM3: number; usedM3: number }) =>
        p.allocatedM3 > 0 ? Math.round((p.usedM3 / p.allocatedM3) * 100) : 0;
      const allocated = active.reduce((s, p) => s + p.allocatedM3, 0);
      const used = active.reduce((s, p) => s + p.usedM3, 0);
      const thisMonth = blocked.filter((b) => b.recordedAt.slice(0, 7) === today.slice(0, 7));
      const thisYear = blocked.filter((b) => b.recordedAt.slice(0, 4) === today.slice(0, 4));
      const soon = overview.documents
        .filter((doc) => doc.status === 'ACTIVE')
        .map((doc) => ({ doc, days: diffDays(today, doc.expiresOn) }))
        .filter(({ days }) => days >= 0 && days <= 30)
        .sort((a, b) => a.days - b.days);

      d = mapKpi(d, 'Active permits', (k) => ({
        ...k,
        value: String(active.length),
        href: '/licence-permit/felling-permit',
      }));
      d = mapKpi(d, 'Expiring ≤ 30 days', (k) => ({
        ...k,
        value: String(soon.length),
        tone: soon.some(({ days }) => days <= 7) ? 'crit' : soon.length ? 'warn' : 'ok',
        href: EXPIRY_HREF,
      }));
      d = mapKpi(d, 'Quota used (all)', (k) => ({
        ...k,
        value: `${allocated > 0 ? Math.round((used / allocated) * 100) : 0}%`,
        href: QUOTA_HREF,
      }));
      d = mapKpi(d, 'Blocked attempts (month)', (k) => ({
        ...k,
        value: String(thisMonth.length),
        tone: thisMonth.length ? 'crit' : 'ok',
        href: BLOCKED_HREF,
      }));
      d = mapKpi(d, 'Blocked attempts (YTD)', (k) => ({
        ...k,
        value: String(thisYear.length),
        tone: thisYear.length ? 'warn' : 'ok',
        href: BLOCKED_HREF,
      }));

      const needsAction = [
        ...soon.map(({ doc, days }): Cell[] => [
          doc.reference,
          badge(days === 0 ? 'Expires today' : `Expires in ${days} days`, days <= 7 ? 'crit' : 'warn'),
          date(doc.expiresOn),
          '-',
          { link: 'Open', href: EXPIRY_HREF },
        ]),
        ...active
          .filter((p) => pct(p) >= 90)
          .map((p): Cell[] => [
            p.reference,
            badge(pct(p) >= 100 ? 'Quota fully used' : `${pct(p)}% of quota used`, pct(p) >= 100 ? 'crit' : 'warn'),
            date(p.validUntil),
            `${Math.max(0, Math.round((p.allocatedM3 - p.usedM3) * 10) / 10)} m³`,
            { link: 'Open', href: `${QUOTA_HREF}?permit=${encodeURIComponent(p.id)}` },
          ]),
      ];

      d = {
        ...d,
        widgets: d.widgets.map((w): Widget => {
          if (w.type === 'bars' && w.title === 'Quota used % by permit') {
            return {
              ...w,
              labels: active.map((p) => p.reference),
              series: [{ name: 'Quota used', values: active.map(pct) }],
            };
          }
          if (w.type === 'alerts' && w.title === 'Alerts') {
            const items = [
              ...thisMonth.slice(0, 2).map((b) => ({
                text: `Felling blocked: ${b.volumeM3} m³ on ${b.permitId} (${b.recordedBy})`,
                tone: 'crit' as const,
              })),
              ...soon.slice(0, 3).map(({ doc, days }) => ({
                text: `${doc.reference} expires ${days === 0 ? 'today' : `in ${days} days`}`,
                tone: days <= 7 ? ('crit' as const) : ('warn' as const),
              })),
            ];
            return {
              ...w,
              items: items.length ? items : [{ text: 'Nothing needs attention', tone: 'ok' }],
              viewAllHref: EXPIRY_HREF,
            };
          }
          if (w.type === 'table' && w.title === 'Permits needing action') {
            return { ...w, rows: needsAction.slice(0, 6), viewAllHref: EXPIRY_HREF };
          }
          if (w.type === 'table' && w.title === 'Blocked attempts') {
            return {
              ...w,
              viewAllHref: BLOCKED_HREF,
              rows: thisYear
                .slice(0, 5)
                .map((b): Cell[] => [
                  date(b.recordedAt),
                  badge('BR-01 quota', 'crit'),
                  `${b.reference} · ${b.permitId}`,
                  b.recordedBy,
                ]),
            };
          }
          return w;
        }),
      };
    } catch {
      /* keep the sample values */
    }
  }

  return d;
}
