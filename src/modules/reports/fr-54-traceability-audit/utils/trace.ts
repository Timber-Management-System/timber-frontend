/**
 * FR-54 traceability & audit calculations (pure, no React).
 *
 * Records form a chain: PERMIT → TREE → LOG → PRODUCTION order → BATCH of sawn timber → INVOICE
 * → CUSTOMER. Each record lists its parents, so any record can be traced backward (to the tree and
 * permit, BR-03) and forward (to the customers who bought it).
 */
import { checkTransportTolerance } from '../../../../business-rules/br-11-transport-tolerance/index.ts';
import type { RuleResult } from '../../../../business-rules/rule-result.ts';

export type NodeKind = 'PERMIT' | 'TREE' | 'LOG' | 'PRODUCTION' | 'BATCH' | 'INVOICE' | 'CUSTOMER';
export const KIND_ORDER: NodeKind[] = ['PERMIT', 'TREE', 'LOG', 'PRODUCTION', 'BATCH', 'INVOICE', 'CUSTOMER'];

export interface TraceNode {
  id: string;
  kind: NodeKind;
  label: string;
  sub?: string;
  date?: string;
  parents: string[];
  /** PERMIT: quota. LOG: felled volume. BATCH: sawn volume. */
  m3?: number;
  /** LOG only: volume loaded on the truck and received at the mill (undefined = not received yet). */
  loadedM3?: number;
  receivedM3?: number;
}

export type Graph = Map<string, TraceNode>;

export function buildGraph(nodes: TraceNode[]): Graph {
  return new Map(nodes.map((n) => [n.id.toUpperCase(), n]));
}

function childrenIndex(graph: Graph): Map<string, string[]> {
  const index = new Map<string, string[]>();
  for (const n of graph.values()) {
    for (const p of n.parents) {
      const key = p.toUpperCase();
      index.set(key, [...(index.get(key) ?? []), n.id.toUpperCase()]);
    }
  }
  return index;
}

/** Finds a record by its ID, or a customer by name. */
export function findNode(graph: Graph, query: string): TraceNode | undefined {
  const q = query.trim().toUpperCase();
  if (!q) return undefined;
  return graph.get(q) ?? [...graph.values()].find((n) => n.kind === 'CUSTOMER' && n.label.toUpperCase().includes(q));
}

function walk(start: string, next: (id: string) => string[]): Set<string> {
  const seen = new Set<string>();
  const stack = [...next(start)];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...next(id));
  }
  return seen;
}

export interface TraceResult {
  start: TraceNode;
  /** Every related record, grouped by kind in chain order. */
  chain: Record<NodeKind, TraceNode[]>;
  backward: number;
  forward: number;
  /** BR-03: logs in the chain that do not lead back to a tree and a permit. */
  broken: TraceNode[];
}

export function trace(graph: Graph, start: TraceNode): TraceResult {
  const children = childrenIndex(graph);
  const up = walk(start.id.toUpperCase(), (id) => (graph.get(id)?.parents ?? []).map((p) => p.toUpperCase()));
  const down = walk(start.id.toUpperCase(), (id) => children.get(id) ?? []);
  const chain = Object.fromEntries(KIND_ORDER.map((k) => [k, [] as TraceNode[]])) as Record<NodeKind, TraceNode[]>;
  for (const id of new Set([start.id.toUpperCase(), ...up, ...down])) {
    const n = graph.get(id);
    if (n) chain[n.kind].push(n);
  }
  for (const k of KIND_ORDER) chain[k].sort((a, b) => a.id.localeCompare(b.id));
  return {
    start,
    chain,
    backward: up.size,
    forward: down.size,
    broken: chain.LOG.filter((l) => !logTraceable(graph, l)),
  };
}

/** BR-03: a log must lead to a tree, and that tree to a permit. */
export function logTraceable(graph: Graph, log: TraceNode): boolean {
  const tree = log.parents.map((p) => graph.get(p.toUpperCase())).find((n) => n?.kind === 'TREE');
  return Boolean(tree && tree.parents.some((p) => graph.get(p.toUpperCase())?.kind === 'PERMIT'));
}

export function brokenLogs(graph: Graph): TraceNode[] {
  return [...graph.values()].filter((n) => n.kind === 'LOG' && !logTraceable(graph, n));
}

export type ReconStatus = 'OVER_QUOTA' | 'INVESTIGATION' | 'IN_TRANSIT' | 'RECONCILED';

export interface ReconRow {
  permit: TraceNode;
  quotaM3: number;
  felledM3: number;
  receivedM3: number;
  inTransitM3: number;
  sawnInputM3: number;
  outputM3: number;
  soldM3: number;
  inYardM3: number;
  transport: RuleResult;
  transportDiffM3: number;
  status: ReconStatus;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Mass balance for one permit. Sawn output is shared between permits by each production order's
 * input, so an order that mixed logs from two permits is split fairly.
 */
export function reconcile(graph: Graph, permit: TraceNode, tolerancePercent?: number): ReconRow {
  const children = childrenIndex(graph);
  const below = walk(permit.id.toUpperCase(), (id) => children.get(id) ?? []);
  const logs = [...below].map((id) => graph.get(id)!).filter((n) => n.kind === 'LOG');
  const received = logs.filter((l) => l.receivedM3 !== undefined);
  const felledM3 = r2(logs.reduce((s, l) => s + (l.m3 ?? 0), 0));
  const receivedM3 = r2(received.reduce((s, l) => s + (l.receivedM3 ?? 0), 0));
  const loadedOfReceived = r2(received.reduce((s, l) => s + (l.loadedM3 ?? l.m3 ?? 0), 0));
  const inTransitM3 = r2(logs.filter((l) => l.receivedM3 === undefined).reduce((s, l) => s + (l.m3 ?? 0), 0));

  let sawnInputM3 = 0;
  let outputM3 = 0;
  let soldM3 = 0;
  const orders = [...graph.values()].filter((n) => n.kind === 'PRODUCTION');
  for (const order of orders) {
    const inputs = order.parents
      .map((p) => graph.get(p.toUpperCase()))
      .filter((n): n is TraceNode => n?.kind === 'LOG');
    const total = inputs.reduce((s, l) => s + (l.receivedM3 ?? l.m3 ?? 0), 0);
    const mine = inputs
      .filter((l) => below.has(l.id.toUpperCase()))
      .reduce((s, l) => s + (l.receivedM3 ?? l.m3 ?? 0), 0);
    if (!mine || !total) continue;
    const share = mine / total;
    sawnInputM3 += mine;
    for (const batchId of children.get(order.id.toUpperCase()) ?? []) {
      const batch = graph.get(batchId);
      if (batch?.kind !== 'BATCH') continue;
      outputM3 += (batch.m3 ?? 0) * share;
      if ((children.get(batchId) ?? []).some((c) => graph.get(c)?.kind === 'INVOICE'))
        soldM3 += (batch.m3 ?? 0) * share;
    }
  }

  const transport = checkTransportTolerance({ loadedM3: loadedOfReceived, receivedM3, tolerancePercent });
  const quotaM3 = permit.m3 ?? 0;
  let status: ReconStatus = 'RECONCILED';
  if (felledM3 > quotaM3) status = 'OVER_QUOTA';
  else if (!transport.ok) status = 'INVESTIGATION';
  else if (inTransitM3 > 0) status = 'IN_TRANSIT';

  return {
    permit,
    quotaM3,
    felledM3,
    receivedM3,
    inTransitM3,
    sawnInputM3: r2(sawnInputM3),
    outputM3: r2(outputM3),
    soldM3: r2(soldM3),
    inYardM3: r2(outputM3 - soldM3),
    transport,
    transportDiffM3: r2(receivedM3 - loadedOfReceived),
    status,
  };
}

export function reconcileAll(graph: Graph, tolerancePercent?: number): ReconRow[] {
  return [...graph.values()]
    .filter((n) => n.kind === 'PERMIT')
    .map((p) => reconcile(graph, p, tolerancePercent))
    .sort((a, b) => a.permit.id.localeCompare(b.permit.id));
}
