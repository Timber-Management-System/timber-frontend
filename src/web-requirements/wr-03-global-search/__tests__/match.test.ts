import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SearchResult } from '../types/search.types.ts';
import { addRecent, countByGroup, findMatches, score } from '../utils/match.ts';

const result = (over: Partial<SearchResult>): SearchResult => ({
  id: over.code ?? 'x',
  group: 'permits',
  code: 'PER-010',
  title: '',
  detail: [],
  href: '/licence-permit/felling-permit',
  keywords: [],
  ...over,
});

const permit = result({ code: 'PER-010', title: 'Teak', keywords: ['Site A', 'Lot 4'] });
const tree = result({ group: 'trees', code: 'TREE-025', title: 'Teak · 1.62 m³', keywords: ['PER-010', 'Site A'] });
const log = result({ group: 'logs', code: 'LOG-001', title: 'Mahogany', keywords: ['TREE-031'] });
const customer = result({ group: 'customers', code: 'CUS-001', title: 'Green Wood Traders', keywords: ['Kamal Perera'] });

test('an exact code beats a code prefix, which beats a linked record', () => {
  assert.equal(score(permit, 'per-010'), 100);
  assert.equal(score(permit, 'PER-01'), 80);
  assert.equal(score(tree, 'PER-010'), 50);
  assert.deepEqual(
    findMatches([tree, permit], 'PER-010').map((r) => r.code),
    ['PER-010', 'TREE-025'],
  );
});

test('matches names and loose words, ignoring case, accents and extra spaces', () => {
  assert.ok(score(customer, '  green   wood ') > 0);
  assert.ok(score(customer, 'traders green') > 0);
  assert.ok(score(customer, 'pérera') > 0);
  assert.equal(score(customer, 'oak'), 0);
  assert.equal(score(customer, '   '), 0);
});

test('counts results per group', () => {
  const counts = countByGroup(findMatches([permit, tree, log, customer], 'teak'));
  assert.equal(counts.permits, 1);
  assert.equal(counts.trees, 1);
  assert.equal(counts.logs, 0);
});

test('recent searches: newest first, no duplicates, capped', () => {
  assert.deepEqual(addRecent(['LOG-001', 'teak'], 'Teak'), ['Teak', 'LOG-001']);
  assert.deepEqual(addRecent(['a'], '  '), ['a']);
  assert.equal(addRecent(['a', 'b', 'c', 'd', 'e', 'f'], 'g').length, 6);
});
