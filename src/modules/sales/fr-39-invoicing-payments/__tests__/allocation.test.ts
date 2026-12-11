import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  invoiceBalance,
  invoiceTotals,
  type LedgerInvoice,
  type SalesLedger,
} from '../../../../shared/types/sales-ledger.ts';
import { allocationProblems, suggestAllocations, unallocated } from '../utils/allocation.ts';

const inv = (id: string, dueDate: string, unitPrice: number): LedgerInvoice => ({
  id,
  number: id.toUpperCase(),
  customerCode: 'C1',
  issueDate: '2026-11-01',
  dueDate,
  lines: [{ description: 'Teak', species: 'Teak', grade: 'A', quantityM3: 1, unitPrice }],
  taxRate: 0,
  status: 'ISSUED',
  createdBy: 'x',
});

const ledger: Pick<SalesLedger, 'invoices' | 'payments' | 'creditNotes'> = {
  invoices: [inv('b', '2026-12-20', 300), inv('a', '2026-11-30', 100), inv('c', '2026-12-25', 50)],
  payments: [
    {
      id: 'p',
      receiptNo: 'R',
      customerCode: 'C1',
      date: '2026-12-01',
      amount: 40,
      method: 'CASH',
      allocations: [{ invoiceId: 'a', amount: 40 }],
      status: 'CLEARED',
      recordedBy: 'x',
      recordedAt: '',
    },
    {
      id: 'q',
      receiptNo: 'Q',
      customerCode: 'C1',
      date: '2026-12-01',
      amount: 50,
      method: 'CHEQUE',
      allocations: [{ invoiceId: 'c', amount: 50 }],
      status: 'PENDING_CLEARANCE',
      recordedBy: 'x',
      recordedAt: '',
    },
  ],
  creditNotes: [],
};

test('balances count cleared payments only; pending cheques do not reduce them', () => {
  assert.equal(invoiceBalance(ledger.invoices[1], ledger), 60);
  assert.equal(invoiceBalance(ledger.invoices[2], ledger), 50);
  assert.equal(invoiceTotals(ledger.invoices[0]).total, 300);
});

test('a payment is spread oldest due date first', () => {
  const rows = suggestAllocations(ledger, 'C1', 200);
  assert.deepEqual(
    rows.map((r) => [r.invoice.id, r.amount]),
    [
      ['a', 60],
      ['b', 140],
      ['c', 0],
    ],
  );
  assert.equal(unallocated(rows, 200), 0);
});

test('the invoice the user started from is paid first', () => {
  assert.deepEqual(suggestAllocations(ledger, 'C1', 50, 'c').map((r) => [r.invoice.id, r.amount])[0], ['c', 50]);
});

test('over-allocation is reported', () => {
  const rows = suggestAllocations(ledger, 'C1', 100);
  rows[1].amount = 500;
  assert.ok(allocationProblems(rows, 100).includes('invoicing.errors.ALLOCATION_EXCEEDS_BALANCE'));
  assert.ok(allocationProblems(rows, 100).includes('invoicing.errors.OVER_ALLOCATED'));
});
