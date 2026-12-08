import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LedgerCustomer, LedgerInvoice, SalesLedger } from '../../../../shared/types/sales-ledger.ts';
import { findCustomerByEmail, orderStepIndex, portalSummary, scopeLedger } from '../utils/portal.ts';

const TODAY = '2026-12-08';

const customer = (code: string, email: string): LedgerCustomer => ({
  code,
  name: code,
  type: 'Contractor',
  creditLimit: 1_000_000,
  paymentTermsDays: 30,
  onHold: false,
  contactName: code,
  contactEmail: email,
  phone: '',
  portalAccess: 'ACTIVE',
});

const invoice = (id: string, code: string, status: LedgerInvoice['status'], dueDate: string): LedgerInvoice => ({
  id,
  number: id,
  customerCode: code,
  issueDate: '2026-11-01',
  dueDate,
  lines: [{ description: 'Teak', species: 'Teak', grade: 'A', quantityM3: 1, unitPrice: 100_000 }],
  taxRate: 18,
  status,
  createdBy: 'staff',
});

function ledger(): SalesLedger {
  return {
    customers: [customer('A', 'buyer@a.lk'), customer('B', 'buyer@b.lk')],
    invoices: [
      invoice('A1', 'A', 'ISSUED', '2026-12-01'),
      invoice('A2', 'A', 'DRAFT', '2026-12-30'),
      invoice('A3', 'A', 'ISSUED', '2026-12-30'),
      invoice('B1', 'B', 'ISSUED', '2026-12-01'),
    ],
    payments: [],
    creditNotes: [
      {
        id: 'n1',
        number: 'CN-1',
        customerCode: 'A',
        invoiceId: 'A1',
        amount: 18_000,
        reason: 'x',
        status: 'APPROVED',
        requestedBy: 'Sales person',
        decidedBy: 'Accountant',
        decisionNote: 'internal',
        createdAt: '2026-12-02T10:00:00+05:30',
      },
      {
        id: 'n2',
        number: 'CN-2',
        customerCode: 'A',
        invoiceId: 'A3',
        amount: 5_000,
        reason: 'x',
        status: 'PENDING',
        requestedBy: 'Sales person',
        createdAt: '2026-12-02T10:00:00+05:30',
      },
    ],
    orders: [
      {
        ref: 'SO-A',
        customerCode: 'A',
        date: '2026-12-01',
        summary: 'Teak',
        quantityM3: 1,
        amount: 118_000,
        status: 'DISPATCHED',
        deliveries: [
          { noteNo: 'DN-1', date: '2026-12-09', vehicle: 'X', driver: 'Y', status: 'IN_TRANSIT', quantityM3: 1 },
        ],
      },
      {
        ref: 'SO-B',
        customerCode: 'B',
        date: '2026-12-01',
        summary: 'Teak',
        quantityM3: 1,
        amount: 1,
        status: 'CONFIRMED',
        deliveries: [],
      },
    ],
    overrides: [],
    cases: [
      {
        id: 'c1',
        ref: 'RC-1',
        type: 'COMPLAINT',
        customerCode: 'A',
        raisedAt: '2026-12-01T10:00:00+05:30',
        dueBy: '2026-12-08',
        channel: 'PORTAL',
        category: 'QUALITY',
        description: 'x',
        items: [],
        status: 'OPEN',
        assignedTo: 'Sales person',
        messages: [
          { at: '1', by: 'A', text: 'from customer', external: true },
          { at: '2', by: 'Sales', text: 'internal note', external: false },
        ],
      },
    ],
  };
}

test('email finds the customer, ignoring case', () => {
  assert.equal(findCustomerByEmail(ledger(), ' Buyer@A.lk ')?.code, 'A');
  assert.equal(findCustomerByEmail(ledger(), 'nobody@x.lk'), undefined);
});

test('scoping keeps only the customer’s own records and strips internal data', () => {
  const a = scopeLedger(ledger(), 'A')!;
  assert.deepEqual(
    a.invoices.map((i) => i.id),
    ['A1', 'A3'],
  ); // no draft, nothing of B
  assert.deepEqual(
    a.orders.map((o) => o.ref),
    ['SO-A'],
  );
  assert.deepEqual(
    a.creditNotes.map((n) => n.id),
    ['n1'],
  ); // pending note hidden
  assert.equal(a.creditNotes[0].decisionNote, undefined);
  assert.equal(a.creditNotes[0].requestedBy, '');
  assert.deepEqual(
    a.cases[0].messages.map((m) => m.text),
    ['from customer'],
  );
  assert.equal(a.cases[0].assignedTo, undefined);
  assert.equal('portalAccess' in a.customer, false);
  assert.equal(JSON.stringify(a).includes('"B'), false);
  assert.equal(scopeLedger(ledger(), 'Z'), null);
});

test('summary: balance after approved credit notes, overdue, next delivery', () => {
  const s = portalSummary(scopeLedger(ledger(), 'A')!, TODAY);
  assert.equal(s.balance, 118_000 - 18_000 + 118_000);
  assert.equal(s.overdue, 100_000);
  assert.equal(s.overdueCount, 1);
  assert.equal(s.openOrders, 1);
  assert.equal(s.nextDelivery?.noteNo, 'DN-1');
  assert.equal(s.openCases, 1);
});

test('order steps', () => {
  assert.equal(orderStepIndex('CONFIRMED'), 0);
  assert.equal(orderStepIndex('DELIVERED'), 4);
  assert.equal(orderStepIndex('CANCELLED'), -1);
});
