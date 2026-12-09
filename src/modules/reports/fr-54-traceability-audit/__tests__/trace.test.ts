import assert from 'node:assert/strict';
import { test } from 'node:test';

import { brokenLogs, buildGraph, findNode, reconcile, trace, type TraceNode } from '../utils/trace.ts';

const nodes: TraceNode[] = [
  { id: 'FP-1', kind: 'PERMIT', label: 'FP-1', parents: [], m3: 10 },
  { id: 'FP-2', kind: 'PERMIT', label: 'FP-2', parents: [], m3: 10 },
  { id: 'TREE-1', kind: 'TREE', label: 'TREE-1', parents: ['FP-1'] },
  { id: 'TREE-2', kind: 'TREE', label: 'TREE-2', parents: ['FP-2'] },
  { id: 'LOG-001', kind: 'LOG', label: 'LOG-001', parents: ['TREE-1'], m3: 2, loadedM3: 2, receivedM3: 2 },
  { id: 'LOG-002', kind: 'LOG', label: 'LOG-002', parents: ['TREE-1'], m3: 2, loadedM3: 2, receivedM3: 1.9 },
  { id: 'LOG-003', kind: 'LOG', label: 'LOG-003', parents: ['TREE-2'], m3: 4, loadedM3: 4, receivedM3: 4 },
  { id: 'LOG-004', kind: 'LOG', label: 'LOG-004', parents: ['TREE-2'], m3: 1 }, // not received yet
  { id: 'LOG-099', kind: 'LOG', label: 'LOG-099', parents: [] }, // broken link
  { id: 'PO-1', kind: 'PRODUCTION', label: 'PO-1', parents: ['LOG-001', 'LOG-003'] },
  { id: 'FT-1', kind: 'BATCH', label: 'FT-1', parents: ['PO-1'], m3: 3 },
  { id: 'FT-2', kind: 'BATCH', label: 'FT-2', parents: ['PO-1'], m3: 0.6 },
  { id: 'INV-1', kind: 'INVOICE', label: 'INV-1', parents: ['FT-1'] },
  { id: 'C-1', kind: 'CUSTOMER', label: 'ABC Builders', parents: ['INV-1'] },
];
const graph = buildGraph(nodes);

test('find by ID (any case) or customer name', () => {
  assert.equal(findNode(graph, 'log-003')?.id, 'LOG-003');
  assert.equal(findNode(graph, 'abc')?.id, 'C-1');
  assert.equal(findNode(graph, 'nothing'), undefined);
});

test('backward from an invoice reaches both permits; forward from a permit reaches the customer', () => {
  const back = trace(graph, findNode(graph, 'INV-1')!);
  assert.deepEqual(
    back.chain.PERMIT.map((n) => n.id),
    ['FP-1', 'FP-2'],
  );
  assert.deepEqual(
    back.chain.CUSTOMER.map((n) => n.id),
    ['C-1'],
  );
  const fwd = trace(graph, findNode(graph, 'FP-1')!);
  assert.deepEqual(
    fwd.chain.LOG.map((n) => n.id),
    ['LOG-001', 'LOG-002'],
  );
  assert.equal(fwd.chain.CUSTOMER.length, 1);
  assert.equal(fwd.backward, 0);
});

test('BR-03: a log without a tree and permit is reported', () => {
  assert.deepEqual(
    brokenLogs(graph).map((n) => n.id),
    ['LOG-099'],
  );
});

test('mass balance splits a mixed production order by input share', () => {
  const fp2 = reconcile(graph, graph.get('FP-2')!);
  assert.equal(fp2.felledM3, 5);
  assert.equal(fp2.receivedM3, 4);
  assert.equal(fp2.inTransitM3, 1);
  assert.equal(fp2.sawnInputM3, 4);
  assert.equal(fp2.outputM3, 2.4); // 3.6 × 4/6
  assert.equal(fp2.soldM3, 2); // FT-1 3 × 4/6
  assert.equal(fp2.inYardM3, 0.4);
  assert.equal(fp2.status, 'IN_TRANSIT');
});

test('BR-11: a received shortfall over tolerance needs an investigation; over quota comes first', () => {
  const fp1 = reconcile(graph, graph.get('FP-1')!);
  assert.equal(fp1.transportDiffM3, -0.1);
  assert.equal(fp1.status, 'INVESTIGATION'); // 2.5 % > 2 %
  assert.equal(reconcile(graph, graph.get('FP-1')!, 5).status, 'RECONCILED');
  const small = buildGraph(nodes.map((n) => (n.id === 'FP-1' ? { ...n, m3: 3 } : n)));
  assert.equal(reconcile(small, small.get('FP-1')!).status, 'OVER_QUOTA');
});
