/**
 * FR-54 traceability & audit API. Components call these functions, never fetch.
 *
 * Backend (REPORTS read):
 *   GET /reports/traceability -> { nodes, tolerancePercent, rows }
 *     nodes: PERMIT → TREE → LOG → PRODUCTION → BATCH → INVOICE → CUSTOMER, each with its parents.
 *       LOG receivedM3 is absent until the log is received at the mill. Ids are the record numbers.
 *     tolerancePercent: the BR-11 transport tolerance from the FR-58 transport settings.
 *     rows: the server's permit-to-sale reconciliation (the same rules as utils/trace.ts).
 *   GET /reports/traceability?format=csv|pdf -> the reconciliation and the BR-03 broken logs.
 *
 * Shares (permit or sales approvers, never the Auditor; others get 403):
 *   GET  /reports/traceability/shared-links -> SharedLink[] (newest first)
 *   POST /reports/traceability/shared-links { recipient, email, scope, expiresOn } -> 201 SharedLink
 *     422 INVALID_RECIPIENT, INVALID_EXPIRY (after today, at most 30 days), INVALID_SCOPE (ALL or a
 *     permit number)
 *   POST /reports/traceability/shared-links/{id}/revoke -> SharedLink; 409 ALREADY_REVOKED, 404
 */
import { DEFAULT_TOLERANCE_PERCENT } from '@/business-rules/br-11-transport-tolerance';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { readLedger } from '@/shared/lib/mock/sales-ledger.mock';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { TraceNode } from '../utils/trace';

const ENDPOINT = { graph: '/reports/traceability', links: '/reports/traceability/shared-links' };
const LINKS_KEY = 'fr54-shared-links-v1';

export interface TraceabilityData {
  nodes: TraceNode[];
  tolerancePercent: number;
}

export interface SharedLink {
  id: string;
  recipient: string;
  email: string;
  /** Permit ID, or 'ALL'. */
  scope: string;
  expiresOn: string;
  createdBy: string;
  createdAt: string;
  revokedAt?: string;
  revokedBy?: string;
}

export type SharedLinkInput = Pick<SharedLink, 'recipient' | 'email' | 'scope' | 'expiresOn'>;

interface PermitSeed {
  id: string;
  site: string;
  species: string;
  quota: number;
  trees: number;
  /** Felled m³ per log. */
  logs: number[];
  /** Received m³ = loaded × factor; undefined = still on the truck. */
  received: (number | undefined)[];
}

const PERMITS: PermitSeed[] = [
  {
    id: 'FP-2026-001',
    site: 'Ratnapura South Lot A',
    species: 'Teak',
    quota: 120,
    trees: 4,
    logs: [3.1, 2.9, 2.6, 3.4, 3.0, 2.8, 3.3, 2.7, 3.2, 2.9, 3.0, 2.6],
    received: Array(12).fill(0.996),
  },
  {
    id: 'FP-2026-002',
    site: 'Kalutara Ridge Block 2',
    species: 'Mahogany',
    quota: 90,
    trees: 3,
    logs: [4.6, 4.1, 4.4, 4.0, 4.3, 4.2, 4.1, 4.4, 3.9],
    received: [1, 1, 1, 0.93, 0.94, 0.92, 1, 1, 1], // one truck arrived short: BR-11
  },
  {
    id: 'FP-2026-003',
    site: 'Kegalle Block B',
    species: 'Hora',
    quota: 65,
    trees: 2,
    logs: [4.8, 4.4, 4.6, 4.3, 4.5, 4.2],
    received: [1, 1, 1, 1, undefined, undefined], // last trip still on the road
  },
];

/** Production orders: [order, permit index, log numbers (1-based), batches [id, m³, product, invoice id?]]. */
const ORDERS: [string, number, number[], [string, number, string, string?][]][] = [
  [
    'PO-0047',
    0,
    [1, 2, 3, 4, 5, 6],
    [
      ['FT-0101', 6, 'Teak sawn timber 2" × 6"', 'inv-0280'],
      ['FT-0102', 4.8, 'Teak sawn timber 2" × 6"', 'inv-0262'],
    ],
  ],
  [
    'PO-0049',
    0,
    [7, 8, 9, 10],
    [
      ['FT-0103', 3, 'Teak sawn timber 2" × 6"', 'inv-0289'],
      ['FT-0104', 3.4, 'Teak planks 1" × 6"'],
    ],
  ],
  [
    'PO-0048',
    1,
    [1, 2, 3, 4, 5, 6, 7],
    [
      ['FT-0201', 1.67, 'Mahogany planks 1" × 8"', 'inv-0280'],
      ['FT-0202', 3, 'Mahogany planks 1" × 8"', 'inv-0248'],
      ['FT-0203', 9.8, 'Mahogany planks 1" × 8"'],
    ],
  ],
  [
    'PO-0050',
    2,
    [1, 2, 3],
    [
      ['FT-0301', 0.24, 'Teak sawn timber 2" × 6"', 'inv-0248'],
      ['FT-0302', 6.1, 'Hora beams 4" × 4"'],
    ],
  ],
];

function seedGraph(): TraceNode[] {
  const today = companyToday();
  const nodes: TraceNode[] = [];
  const logId = (p: number, i: number) => `LOG-2026-${String((p + 1) * 100 + i).padStart(5, '0')}`;
  PERMITS.forEach((p, pi) => {
    nodes.push({ id: p.id, kind: 'PERMIT', label: p.id, sub: `${p.site} · ${p.species}`, parents: [], m3: p.quota });
    for (let t = 1; t <= p.trees; t++) {
      nodes.push({
        id: `TREE-${(pi + 1) * 100 + t}`,
        kind: 'TREE',
        label: `TREE-${(pi + 1) * 100 + t}`,
        sub: `${p.species} · ${p.site}`,
        date: addDays(today, -(80 - pi * 10 - t)),
        parents: [p.id],
      });
    }
    p.logs.forEach((m3, i) => {
      const factor = p.received[i];
      nodes.push({
        id: logId(pi, i + 1),
        kind: 'LOG',
        label: logId(pi, i + 1),
        sub: `${p.species} · ${m3} m³`,
        date: addDays(today, -(78 - pi * 10 - Math.floor(i / 3))),
        parents: [`TREE-${(pi + 1) * 100 + Math.floor(i / 3) + 1}`],
        m3,
        loadedM3: m3,
        receivedM3: factor === undefined ? undefined : Math.round(m3 * factor * 1000) / 1000,
      });
    });
  });
  // A log tag recorded without its tree (BR-03): should show as a broken link.
  nodes.push({
    id: 'LOG-2026-00399',
    kind: 'LOG',
    label: 'LOG-2026-00399',
    sub: 'Teak · 2.2 m³',
    parents: [],
    m3: 2.2,
  });

  const ledger = readLedger();
  const invoiceNodes = new Map<string, TraceNode>();
  ORDERS.forEach(([order, pi, logNos, batches], oi) => {
    nodes.push({
      id: order,
      kind: 'PRODUCTION',
      label: order,
      sub: PERMITS[pi].species,
      date: addDays(today, -(40 - oi * 6)),
      parents: logNos.map((n) => logId(pi, n)),
    });
    for (const [batch, m3, product, invoiceId] of batches) {
      nodes.push({ id: batch, kind: 'BATCH', label: batch, sub: product, m3, parents: [order] });
      const invoice = invoiceId && ledger.invoices.find((i) => i.id === invoiceId);
      if (!invoice) continue;
      const existing = invoiceNodes.get(invoice.number);
      if (existing) {
        existing.parents.push(batch);
        continue;
      }
      const customer = ledger.customers.find((c) => c.code === invoice.customerCode);
      const node: TraceNode = {
        id: invoice.number,
        kind: 'INVOICE',
        label: invoice.number,
        sub: customer?.name,
        date: invoice.issueDate,
        parents: [batch],
      };
      invoiceNodes.set(invoice.number, node);
      nodes.push(node);
      const custNode = nodes.find((n) => n.id === invoice.customerCode);
      if (custNode) custNode.parents.push(invoice.number);
      else {
        nodes.push({
          id: invoice.customerCode,
          kind: 'CUSTOMER',
          label: customer?.name ?? invoice.customerCode,
          sub: invoice.customerCode,
          parents: [invoice.number],
        });
      }
    }
  });
  return nodes;
}

const fail = (code: string, status = 422): never => {
  throw new MockApiError(code, status);
};

export async function loadTraceability(): Promise<TraceabilityData> {
  if (!USE_MOCK_API) return api.get<TraceabilityData>(ENDPOINT.graph);
  await mockDelay();
  return { nodes: seedGraph(), tolerancePercent: DEFAULT_TOLERANCE_PERCENT };
}

function seedLinks(): SharedLink[] {
  const today = companyToday();
  return [
    {
      id: 'sl-001',
      recipient: 'Forest Department – Ratnapura range office',
      email: 'range.ratnapura@forest.gov.lk',
      scope: 'FP-2026-001',
      expiresOn: addDays(today, 9),
      createdBy: 'Nimal Perera',
      createdAt: `${addDays(today, -5)}T09:20:00+05:30`,
    },
    {
      id: 'sl-002',
      recipient: 'External auditor – year-end review',
      email: 'audit@kpmg-example.lk',
      scope: 'ALL',
      expiresOn: addDays(today, -12),
      createdBy: 'Chandra Rajapaksha',
      createdAt: `${addDays(today, -42)}T14:05:00+05:30`,
    },
  ];
}

export async function listSharedLinks(): Promise<SharedLink[]> {
  if (!USE_MOCK_API) return api.get<SharedLink[]>(ENDPOINT.links);
  await mockDelay();
  return readMock(LINKS_KEY, seedLinks);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_LINK_DAYS = 30;

/** S-19.9 Share read-only link. The regulator signs in with an Auditor account to open it. */
export async function createSharedLink(input: SharedLinkInput, by: string): Promise<SharedLink> {
  if (!USE_MOCK_API) return api.post<SharedLink>(ENDPOINT.links, input);
  await mockDelay();
  if (!input.recipient.trim() || !EMAIL.test(input.email.trim())) fail('INVALID_RECIPIENT');
  const today = companyToday();
  if (input.expiresOn <= today || input.expiresOn > addDays(today, MAX_LINK_DAYS)) fail('INVALID_EXPIRY');
  const scope = input.scope.trim().toUpperCase();
  const permit = PERMITS.find((p) => p.id.toUpperCase() === scope);
  if (scope !== 'ALL' && !permit) fail('INVALID_SCOPE');
  const links = readMock(LINKS_KEY, seedLinks);
  const link: SharedLink = {
    ...input,
    scope: permit?.id ?? 'ALL',
    recipient: input.recipient.trim(),
    email: input.email.trim(),
    id: `sl-${Date.now().toString(36)}`,
    createdBy: by,
    createdAt: new Date().toISOString(),
  };
  writeMock(LINKS_KEY, [link, ...links]);
  return link;
}

export async function revokeSharedLink(id: string, by: string): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${ENDPOINT.links}/${encodeURIComponent(id)}/revoke`, {});
    return;
  }
  await mockDelay();
  const links = readMock(LINKS_KEY, seedLinks);
  const link = links.find((l) => l.id === id) ?? fail('NOT_FOUND', 404);
  if (link.revokedAt) fail('ALREADY_REVOKED', 409);
  link.revokedAt = new Date().toISOString();
  link.revokedBy = by;
  writeMock(LINKS_KEY, links);
}

export function traceErrorKey(err: unknown): string {
  const code = err instanceof MockApiError ? err.code : err instanceof ApiError ? err.code : undefined;
  return ['INVALID_RECIPIENT', 'INVALID_EXPIRY', 'INVALID_SCOPE', 'ALREADY_REVOKED', 'NOT_FOUND'].includes(code ?? '')
    ? `traceAudit.errors.${code}`
    : 'common.saveError';
}
