import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { InvoiceLine, LedgerInvoice, SalesLedger } from '../../../../shared/types/sales-ledger.ts';
import { ageingTotals, invoiceRows, monthlyTrend, salesBy, salesSummary } from '../utils/report.ts';

const TODAY = '2026-12-09';
const line = (species: string, m3: number, price: number, grade = 'A'): InvoiceLine => ({
  description: `${species} planks`,
  species,
  grade,
  quantityM3: m3,
  unitPrice: price,
});
const invoice = (id: string, code: string, issueDate: string, dueDate: string, lines: InvoiceLine[], status: LedgerInvoice['status'] = 'ISSUED'): LedgerInvoice => ({
  id,
  number: id.toUpperCase(),
  customerCode: code,
  issueDate,
  dueDate,
  lines,
  taxRate: 10,
  status,
  createdBy: 'x',
});

const ledger: SalesLedger = {
  customers: [
    { code: 'C1', name: 'Alpha', type: '', creditLimit: 0, paymentTermsDays: 30, onHold: false, contactName: '', contactEmail: '', phone: '', portalAccess: 'NONE' },
    { code: 'C2', name: 'Beta', type: '', creditLimit: 0, paymentTermsDays: 30, onHold: false, contactName: '', contactEmail: '', phone: '', portalAccess: 'NONE' },
  ],
  invoices: [
    // 1 000 net + 100 VAT; paid in full
    invoice('i1', 'C1', '2026-10-05', '2026-11-04', [line('Teak', 1, 1000)]),
    // 2 000 net + 200 VAT; 500 paid; 35 days overdue
    invoice('i2', 'C2', '2026-10-05', '2026-11-04', [line('Teak', 1, 1000), line('Jak', 2, 500)]),
    // 3 000 net + 300 VAT; not yet due
    invoice('i3', 'C1', '2026-12-01', '2026-12-31', [line('Jak', 3, 1000)]),
    invoice('i4', 'C1', '2026-12-02', '2027-01-01', [line('Teak', 9, 9000)], 'DRAFT'),
  ],
  payments: [
    { id: 'p1', receiptNo: 'R1', customerCode: 'C1', date: '2026-11-01', amount: 1100, method: 'CASH', allocations: [{ invoiceId: 'i1', amount: 1100 }], status: 'CLEARED', recordedBy: 'x', recordedAt: '' },
    { id: 'p2', receiptNo: 'R2', customerCode: 'C2', date: '2026-12-03', amount: 500, method: 'CASH', allocations: [{ invoiceId: 'i2', amount: 500 }], status: 'CLEARED', recordedBy: 'x', recordedAt: '' },
    { id: 'p3', receiptNo: 'R3', customerCode: 'C2', date: '2026-12-04', amount: 700, method: 'CHEQUE', allocations: [{ invoiceId: 'i2', amount: 700 }], status: 'PENDING_CLEARANCE', recordedBy: 'x', recordedAt: '' },
  ],
  creditNotes: [],
  orders: [],
  overrides: [],
  cases: [],
};

test('rows leave out drafts and derive balance, status and ageing from the ledger', () => {
  const rows = invoiceRows(ledger, TODAY);
  assert.deepEqual(rows.map((r) => r.id), ['i3', 'i2', 'i1']);
  const i2 = rows.find((r) => r.id === 'i2')!;
  assert.equal(i2.total, 2200);
  assert.equal(i2.paid, 500, 'an uncleared cheque does not count');
  assert.equal(i2.balance, 1700);
  assert.equal(i2.daysOverdue, 35);
  assert.equal(i2.status, 'OVERDUE');
  assert.equal(i2.bucket, 'D31_60');
  assert.deepEqual(i2.species, ['Teak', 'Jak']);
  assert.equal(rows.find((r) => r.id === 'i1')!.bucket, null);
});

test('summary: sales in the period excl. VAT, receivables as of today', () => {
  const rows = invoiceRows(ledger, TODAY);
  const s = salesSummary(ledger, rows, '2026-12-01', '2026-12-31');
  assert.equal(s.sales, 3000);
  assert.equal(s.quantityM3, 3);
  assert.equal(s.collected, 500);
  assert.equal(s.outstanding, 1700 + 3300);
  assert.equal(s.overdue, 1700);
  assert.equal(s.overdueInvoices, 1);
});

test('trend includes empty months; groups add up to the sales total', () => {
  const rows = invoiceRows(ledger, TODAY);
  assert.deepEqual(monthlyTrend(rows, '2026-10-01', '2026-12-31'), [
    { month: '2026-10', sales: 3000 },
    { month: '2026-11', sales: 0 },
    { month: '2026-12', sales: 3000 },
  ]);
  const bySpecies = salesBy(ledger, rows, 'species');
  assert.deepEqual(bySpecies.map((g) => [g.key, g.sales, g.quantityM3]), [['Jak', 4000, 5], ['Teak', 2000, 2]]);
  assert.equal(bySpecies.reduce((s, g) => s + g.sharePct, 0), 100);
  const byCustomer = salesBy(ledger, rows, 'customer');
  assert.deepEqual(byCustomer.map((g) => [g.label, g.sales, g.invoices]), [['Alpha', 4000, 2], ['Beta', 2000, 1]]);
});

test('ageing buckets hold open balances only', () => {
  const ageing = ageingTotals(invoiceRows(ledger, TODAY));
  assert.deepEqual(ageing.map((a) => [a.bucket, a.amount, a.invoices]), [
    ['CURRENT', 3300, 1],
    ['D1_30', 0, 0],
    ['D31_60', 1700, 1],
    ['D61_90', 0, 0],
    ['D90_PLUS', 0, 0],
  ]);
});
