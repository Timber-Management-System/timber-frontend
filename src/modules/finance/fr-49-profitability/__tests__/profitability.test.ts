import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LedgerCreditNote, LedgerInvoice } from '../../../../shared/types/sales-ledger.ts';
import {
  groupProfit,
  inPeriod,
  marginPct,
  marginTone,
  periodStart,
  profitLines,
  totals,
  type CostRate,
} from '../utils/profitability.ts';

const rates: CostRate[] = [
  { site: 'A', species: 'Teak', parts: { TIMBER: 100, FELLING: 10, TRANSPORT: 10, SAWMILL: 20, OVERHEAD: 10 } },
  { site: 'B', species: 'Jak', parts: { TIMBER: 60, FELLING: 10, TRANSPORT: 10, SAWMILL: 10, OVERHEAD: 0 } },
];
const invoice = (id: string, lines: LedgerInvoice['lines'], extra: Partial<LedgerInvoice> = {}): LedgerInvoice => ({
  id,
  number: id.toUpperCase(),
  customerCode: 'C1',
  issueDate: '2026-12-01',
  dueDate: '2026-12-31',
  lines,
  taxRate: 18,
  status: 'ISSUED',
  createdBy: 'x',
  ...extra,
});
const teak = { description: 'Teak', species: 'Teak', grade: 'A', quantityM3: 2, unitPrice: 200 };
const jak = { description: 'Jak', species: 'Jak', grade: 'B', quantityM3: 1, unitPrice: 100 };
const siteOf = (_: LedgerInvoice, i: number) => (i === 0 ? 'A' : 'B');

test('revenue is before VAT and cost uses the site and species rate', () => {
  const lines = profitLines([invoice('i1', [teak, jak])], [], () => 'Customer', rates, siteOf);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].revenue, 400);
  assert.equal(lines[0].cost, 300);
  assert.equal(lines[1].cost, 90);
  assert.equal(totals(lines).marginPct, 22);
});

test('drafts and voids are left out; credit notes reduce revenue before VAT, spread over lines', () => {
  const credit: LedgerCreditNote = {
    id: 'cn',
    number: 'CN',
    customerCode: 'C1',
    invoiceId: 'i1',
    amount: 118, // 100 + VAT
    reason: 'r',
    status: 'APPROVED',
    requestedBy: 'a',
    createdAt: '2026-12-02',
  };
  const lines = profitLines(
    [invoice('i1', [teak, jak]), invoice('i2', [teak], { status: 'DRAFT' }), invoice('i3', [teak], { status: 'VOID' })],
    [credit],
    () => 'Customer',
    rates,
    siteOf,
  );
  assert.equal(lines.length, 2);
  assert.equal(lines[0].revenue, 320); // 400 − 100 × 400/500
  assert.equal(lines[1].revenue, 80);
});

test('groups put the weakest margin first', () => {
  const lines = profitLines([invoice('i1', [teak, jak])], [], () => 'Customer', rates, siteOf);
  const bySite = groupProfit(lines, 'site');
  assert.deepEqual(
    bySite.map((r) => [r.key, r.marginPct]),
    [
      ['B', 10],
      ['A', 25],
    ],
  );
  assert.equal(groupProfit(lines, 'customer').length, 1);
});

test('margin tone against target and floor', () => {
  const s = { targetPct: 25, floorPct: 10 };
  assert.equal(marginTone(30, s), 'ok');
  assert.equal(marginTone(20, s), 'warn');
  assert.equal(marginTone(5, s), 'crit');
  assert.equal(marginPct(0, 10), 0);
});

test('periods end today', () => {
  assert.equal(periodStart('MONTH', '2026-12-08'), '2026-12-01');
  assert.equal(periodStart('QUARTER', '2026-12-08'), '2026-10-01');
  assert.equal(periodStart('QUARTER', '2026-02-10'), '2025-12-01');
  assert.equal(periodStart('YEAR', '2026-12-08'), '2026-01-01');
  const lines = profitLines([invoice('i1', [teak], { issueDate: '2026-09-30' })], [], () => '', rates, siteOf);
  assert.equal(inPeriod(lines, 'QUARTER', '2026-12-08').length, 0);
  assert.equal(inPeriod(lines, 'YEAR', '2026-12-08').length, 1);
});
