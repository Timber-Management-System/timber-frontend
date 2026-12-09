import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LedgerCustomer, LedgerInvoice, SalesLedger } from '../../../../shared/types/sales-ledger.ts';
import { creditRows, customerStatement, orderCreditCheck, overrideCandidates, standingOf } from '../utils/credit.ts';

const TODAY = '2026-12-08';

const customer = (code: string, creditLimit: number, onHold = false): LedgerCustomer => ({
  code,
  name: code,
  type: 'Contractor',
  creditLimit,
  paymentTermsDays: 30,
  onHold,
  contactName: '',
  contactEmail: '',
  phone: '',
  portalAccess: 'NONE',
});

/** Invoice of `net` LKR + 18 % VAT. */
const invoice = (id: string, code: string, net: number, issueDate: string, dueDate: string): LedgerInvoice => ({
  id,
  number: `INV-${id}`,
  customerCode: code,
  issueDate,
  dueDate,
  lines: [{ description: 'Teak', species: 'Teak', grade: 'A', quantityM3: 1, unitPrice: net }],
  taxRate: 18,
  status: 'ISSUED',
  createdBy: 'test',
});

function ledger(): SalesLedger {
  return {
    customers: [customer('A', 1_000_000), customer('B', 1_000_000), customer('C', 500_000, true), customer('D', 0)],
    invoices: [
      invoice('1', 'A', 500_000, '2026-09-01', '2026-10-01'), // 590 000, 68 days overdue
      invoice('2', 'B', 100_000, '2026-11-20', '2026-12-20'), // 118 000, not due
    ],
    payments: [
      {
        id: 'p1',
        receiptNo: 'RCT-1',
        customerCode: 'A',
        date: '2026-10-15',
        amount: 90_000,
        method: 'BANK_TRANSFER',
        allocations: [{ invoiceId: '1', amount: 90_000 }],
        status: 'CLEARED',
        recordedBy: 'test',
        recordedAt: '2026-10-15T10:00:00+05:30',
      },
      {
        id: 'p2',
        receiptNo: 'RCT-2',
        customerCode: 'A',
        date: '2026-11-15',
        amount: 100_000,
        method: 'CHEQUE',
        allocations: [{ invoiceId: '1', amount: 100_000 }],
        status: 'PENDING_CLEARANCE',
        recordedBy: 'test',
        recordedAt: '2026-11-15T10:00:00+05:30',
      },
    ],
    creditNotes: [],
    orders: [
      {
        ref: 'SO-1',
        customerCode: 'A',
        date: '2026-12-01',
        summary: 'Teak',
        quantityM3: 1,
        amount: 600_000,
        status: 'CONFIRMED',
        deliveries: [],
      },
      {
        ref: 'SO-2',
        customerCode: 'B',
        date: '2026-12-01',
        summary: 'Teak',
        quantityM3: 1,
        amount: 100_000,
        status: 'CONFIRMED',
        deliveries: [],
      },
    ],
    overrides: [],
    cases: [],
  };
}

test('standing: on hold beats everything, then over limit, near limit, overdue, ok', () => {
  const rows = creditRows(ledger(), TODAY);
  const by = Object.fromEntries(rows.map((r) => [r.customer.code, r]));
  // A: 500 000 outstanding + 600 000 order = 1 100 000 > 1 000 000
  assert.equal(by.A.exposure, 1_100_000);
  assert.equal(by.A.standing, 'OVER_LIMIT');
  assert.equal(by.B.standing, 'OK');
  assert.equal(by.C.standing, 'ON_HOLD');
  assert.equal(by.D.standing, 'OK');
  assert.deepEqual(
    rows.map((r) => r.customer.code),
    ['C', 'A', 'B', 'D'],
  );
});

test('standing: near limit from 80 % and overdue when within the limit', () => {
  const l = ledger();
  l.orders = [];
  l.customers[0].creditLimit = 600_000; // 500 000 / 600 000 = 83 %
  assert.equal(standingOf(creditRows(l, TODAY).find((r) => r.customer.code === 'A')!), 'NEAR_LIMIT');
  l.customers[0].creditLimit = 2_000_000;
  assert.equal(creditRows(l, TODAY).find((r) => r.customer.code === 'A')!.standing, 'OVERDUE');
});

test('an order over the limit needs an override; within the limit it does not', () => {
  const l = ledger();
  const a = orderCreditCheck(l, l.orders[0], TODAY);
  assert.equal(a.ok, false);
  assert.equal(!a.ok && a.code, 'CREDIT_LIMIT_EXCEEDED');
  assert.equal(orderCreditCheck(l, l.orders[1], TODAY).ok, true);
  l.customers[0].onHold = true;
  const held = orderCreditCheck(l, l.orders[0], TODAY);
  assert.equal(!held.ok && held.code, 'CUSTOMER_ON_HOLD');
});

test('override candidates skip orders with an open or approved request', () => {
  const l = ledger();
  assert.deepEqual(
    overrideCandidates(l, 'A').map((o) => o.ref),
    ['SO-1'],
  );
  l.overrides.push({
    id: 'o1',
    customerCode: 'A',
    orderRef: 'SO-1',
    amount: 600_000,
    reason: 'x',
    status: 'PENDING',
    requestedBy: 'x',
    requestedAt: '',
  });
  assert.equal(overrideCandidates(l, 'A').length, 0);
});

test('statement: opening balance, running balance, uncleared cheques left out', () => {
  const s = customerStatement(ledger(), 'A', '2026-10-01', '2026-12-31');
  assert.equal(s.opening, 590_000); // invoice issued before the period
  assert.deepEqual(
    s.lines.map((l) => [l.ref, l.balance]),
    [['RCT-1', 500_000]],
  );
  assert.equal(s.closing, 500_000);
  assert.equal(s.totalCredit, 90_000);
  const whole = customerStatement(ledger(), 'A', '2026-01-01', '2026-12-31');
  assert.equal(whole.opening, 0);
  assert.equal(whole.lines.length, 2);
  assert.equal(whole.closing, 500_000);
});
