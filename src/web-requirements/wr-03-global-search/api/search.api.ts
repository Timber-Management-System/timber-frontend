/**
 * WR-03 global search: builds the list of searchable records from each module's own data calls
 * (mock or backend, as each module decides). There is no search endpoint in the backend contract
 * yet; when one exists, call it here (through api-client) and keep the same SearchIndex shape.
 */
import { listFellingPermits } from '@/modules/licence-permit/fr-05-felling-permit';
import { listAllTrees } from '@/modules/site-tree/fr-11-tree-survey';
import { listLogTags } from '@/modules/felling/fr-17-log-tags';
import { fetchTripsData } from '@/modules/transport/fr-20-trips';
import { fetchQuotations } from '@/modules/sales/fr-36-quotations-orders';
import { loadCreditControl } from '@/modules/sales/fr-40-credit-control/api/credit-control.api';
import type { BadgeTone } from '@/shared/components/ui/Badge';
import { addDays, companyToday } from '@/shared/lib/dates';

import { SEARCH_GROUPS, type SearchGroup, type SearchIndex, type SearchResult } from '../types/search.types';

const EXPIRING_DAYS = 30;
const m3 = (value: number, digits = 2) => `${Number(value.toFixed(digits))} m³`;

const TONES: Record<string, BadgeTone> = {
  ACTIVE: 'ok',
  APPROVED: 'ok',
  FELLED: 'ok',
  DELIVERED: 'ok',
  CONFIRMED: 'ok',
  READY: 'ok',
  CONVERTED: 'ok',
  PENDING: 'warn',
  PENDING_APPROVAL: 'warn',
  EXPIRING: 'warn',
  DISCREPANCY: 'warn',
  IN_TRANSIT: 'warn',
  IN_PRODUCTION: 'warn',
  SENT: 'warn',
  ON_HOLD: 'crit',
  SUSPENDED: 'crit',
  EXPIRED: 'crit',
  REJECTED: 'crit',
  VOIDED: 'crit',
  CANCELLED: 'crit',
};
const status = (code: string) => ({ code, tone: TONES[code] ?? 'neutral' });

async function permits(): Promise<SearchResult[]> {
  const today = companyToday();
  const soon = addDays(today, EXPIRING_DAYS);
  return (await listFellingPermits()).map((p): SearchResult => {
    const expiring = p.status === 'ACTIVE' && p.validUntil >= today && p.validUntil <= soon;
    return {
      id: `permits:${p.id}`,
      group: 'permits',
      code: p.permitNo,
      title: p.species.join(', '),
      detail: [
        [p.site, ...p.lots].filter(Boolean).join(' / '),
        { key: 'search.detail.quotaUsed', text: '{used} / {quota} used', values: { used: p.usedM3, quota: m3(p.quotaM3) } },
        { key: 'search.detail.validUntil', text: 'valid until {date}', values: { date: { date: p.validUntil } } },
      ],
      status: status(expiring ? 'EXPIRING' : p.status),
      href: '/licence-permit/felling-permit',
      keywords: [p.licenceNo, p.site, ...p.lots, ...p.species, p.issuedBy],
    };
  });
}

async function trees(): Promise<SearchResult[]> {
  return (await listAllTrees()).map((tree): SearchResult => ({
    id: `trees:${tree.id}`,
    group: 'trees',
    code: tree.treeId,
    title: `${tree.species} · ${m3(tree.volume)}`,
    detail: [tree.siteLot, { key: 'search.detail.surveyedBy', text: 'surveyed by {name}', values: { name: tree.surveyedBy } }],
    status: status(tree.status),
    href: '/site-tree/tree-survey',
    keywords: [tree.siteLot, tree.species, tree.surveyedBy],
  }));
}

async function logs(): Promise<SearchResult[]> {
  return (await listLogTags()).map((log): SearchResult => ({
    id: `logs:${log.id}`,
    group: 'logs',
    code: log.logId,
    title: `${log.species} · ${m3(log.volumeM3, 3)}`,
    detail: [log.treeId, log.siteLot, log.permitId].filter(Boolean),
    status: status(log.status),
    href: '/felling/log-tags',
    keywords: [log.treeId, log.felledRef, log.permitId, log.siteLot, log.species],
  }));
}

async function trips(): Promise<SearchResult[]> {
  return (await fetchTripsData()).trips.map((trip): SearchResult => ({
    id: `trips:${trip.id}`,
    group: 'trips',
    code: trip.tripCode,
    title: `${trip.originSite} → ${trip.destinationMill}`,
    detail: [
      trip.receivedCount === undefined
        ? { key: 'search.detail.logsLoaded', text: '{loaded} logs loaded', values: { loaded: trip.logs.length } }
        : {
            key: 'search.detail.loadedReceived',
            text: '{loaded} loaded / {received} received',
            values: { loaded: trip.logs.length, received: trip.receivedCount },
          },
      trip.vehicleNo,
      trip.driverName,
    ],
    status: status(trip.status),
    href: '/transport/trips',
    keywords: [trip.vehicleNo, trip.driverName, trip.permitRef, trip.deliveryNoteNo ?? '', ...trip.logs.flatMap((l) => [l.logId, l.treeId, l.fellingPermitRef])],
  }));
}

async function quotations(): Promise<SearchResult[]> {
  return (await fetchQuotations()).map((quote): SearchResult => ({
    id: `orders:${quote.id}`,
    group: 'orders',
    code: quote.quoteNo,
    title: quote.customerName,
    detail: [
      { key: 'search.detail.quotation', text: 'Quotation', values: {} },
      `${quote.totalLkr.toLocaleString('en-LK')} LKR`,
      { key: 'search.detail.validUntil', text: 'valid until {date}', values: { date: quote.validUntil } },
    ],
    status: status(quote.status.toUpperCase()),
    href: '/sales/quotations-orders',
    keywords: [quote.customerName],
  }));
}

/** Sales orders and customers come from the shared customer ledger (FR-39…FR-42). */
async function ledger(): Promise<{ orders: SearchResult[]; customers: SearchResult[] }> {
  const { ledger: data } = await loadCreditControl();
  const names = new Map(data.customers.map((c) => [c.code, c.name]));
  const orders = data.orders.map((order): SearchResult => ({
    id: `orders:${order.ref}`,
    group: 'orders',
    code: order.ref,
    title: names.get(order.customerCode) ?? order.customerCode,
    detail: [`${m3(order.quantityM3)} · ${order.summary}`],
    status: status(order.status),
    href: `/sales/credit-control/${encodeURIComponent(order.customerCode)}`,
    keywords: [order.customerCode, order.summary, names.get(order.customerCode) ?? ''],
  }));
  const customers = data.customers.map((customer): SearchResult => ({
    id: `customers:${customer.code}`,
    group: 'customers',
    code: customer.code,
    title: customer.name,
    detail: [customer.type, customer.contactName, customer.phone].filter(Boolean),
    status: customer.onHold ? status('ON_HOLD') : undefined,
    href: `/sales/credit-control/${encodeURIComponent(customer.code)}`,
    keywords: [customer.name, customer.contactName, customer.contactEmail, customer.phone, customer.type],
  }));
  return { orders, customers };
}

/**
 * Everything the search can find. Only sources for allowed groups are called. A source that fails
 * is listed in `failed`; the rest still show.
 */
export async function loadSearchIndex(
  allowed: readonly SearchGroup[] = SEARCH_GROUPS,
): Promise<SearchIndex> {
  const allowedSet = new Set(allowed);
  const sources: { groups: SearchGroup[]; load: () => Promise<SearchResult[]> }[] = [
    { groups: ['permits'], load: permits },
    { groups: ['trees'], load: trees },
    { groups: ['logs'], load: logs },
    { groups: ['trips'], load: trips },
    { groups: ['orders'], load: quotations },
    { groups: ['orders', 'customers'], load: async () => Object.values(await ledger()).flat() },
  ];
  const active = sources.filter((source) => source.groups.some((group) => allowedSet.has(group)));
  const settled = await Promise.allSettled(active.map((source) => source.load()));
  const results: SearchResult[] = [];
  const failed = new Set<SearchGroup>();
  settled.forEach((outcome, index) => {
    if (outcome.status === 'fulfilled') {
      results.push(...outcome.value.filter((result) => allowedSet.has(result.group)));
    } else {
      active[index].groups.filter((group) => allowedSet.has(group)).forEach((group) => failed.add(group));
    }
  });
  return { results, failed: [...failed] };
}
