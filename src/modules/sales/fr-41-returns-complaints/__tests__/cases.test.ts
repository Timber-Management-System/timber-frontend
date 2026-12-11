import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { LedgerCase, LedgerCreditNote, LedgerInvoice } from '../../../../shared/types/sales-ledger.ts';
import {
  analyseCases,
  creditableAmount,
  isLate,
  nextStep,
  resolutionNeedsApproval,
  returnItemProblems,
  suggestedCredit,
} from '../utils/cases.ts';

const TODAY = '2026-12-08';

const base: LedgerCase = {
  id: 'c1',
  ref: 'RC-1',
  type: 'RETURN',
  customerCode: 'A',
  invoiceId: 'i1',
  raisedAt: '2026-12-01T10:00:00+05:30',
  dueBy: '2026-12-08',
  channel: 'PHONE',
  category: 'WRONG_SIZE',
  description: 'x',
  items: [{ description: 'Teak', quantityM3: 0.5, unitPrice: 200_000 }],
  status: 'INSPECTION',
  messages: [],
};

const invoice: LedgerInvoice = {
  id: 'i1',
  number: 'INV-1',
  customerCode: 'A',
  issueDate: '2026-11-01',
  dueDate: '2026-12-01',
  lines: [{ description: 'Teak', species: 'Teak', grade: 'A', quantityM3: 2, unitPrice: 200_000 }],
  taxRate: 18,
  status: 'ISSUED',
  createdBy: 't',
};

const note = (amount: number, status: LedgerCreditNote['status'], caseId?: string): LedgerCreditNote => ({
  id: `n${amount}`,
  number: 'CN',
  customerCode: 'A',
  invoiceId: 'i1',
  caseId,
  amount,
  reason: 'r',
  status,
  requestedBy: 'x',
  createdAt: '2026-12-02T10:00:00+05:30',
});

test('late only while active and past the target date', () => {
  assert.equal(isLate(base, TODAY), false);
  assert.equal(isLate({ ...base, dueBy: '2026-12-07' }, TODAY), true);
  assert.equal(isLate({ ...base, dueBy: '2026-12-07', status: 'CLOSED' }, TODAY), false);
});

test('next step follows the status', () => {
  assert.equal(nextStep(base), 'INSPECT');
  assert.equal(nextStep({ status: 'OPEN' }), 'RESOLVE');
  assert.equal(nextStep({ status: 'AWAITING_APPROVAL' }), 'APPROVE');
  assert.equal(nextStep({ status: 'RESOLVED' }), 'CLOSE');
  assert.equal(nextStep({ status: 'CLOSED' }), 'NONE');
});

test('BR-07: credit notes, replacements and write-offs need approval; a plain reply does not', () => {
  assert.equal(resolutionNeedsApproval('CREDIT_NOTE'), true);
  assert.equal(resolutionNeedsApproval('REPLACEMENT'), true);
  assert.equal(resolutionNeedsApproval('NO_ACTION'), false);
  assert.equal(resolutionNeedsApproval('NO_ACTION', 'WRITE_OFF'), true);
  assert.equal(resolutionNeedsApproval('NO_ACTION', 'RESTOCK'), false);
});

test('suggested credit uses the accepted share of the claim, with VAT', () => {
  assert.equal(suggestedCredit(base, 18), 118_000);
  const inspected = {
    ...base,
    inspection: { acceptedM3: 0.25, condition: 'RESTOCK' as const, notes: '', inspectedBy: '', inspectedAt: '' },
  };
  assert.equal(suggestedCredit(inspected, 18), 59_000);
  assert.equal(suggestedCredit({ items: [] }, 18), 0);
});

test('creditable amount leaves out rejected notes', () => {
  // invoice total 472 000
  assert.equal(creditableAmount(invoice, [note(100_000, 'APPROVED'), note(50_000, 'PENDING')]), 322_000);
  assert.equal(creditableAmount(invoice, [note(100_000, 'REJECTED')]), 472_000);
});

test('return items must be on the invoice and not more than invoiced', () => {
  assert.deepEqual(returnItemProblems([{ description: 'Teak', quantityM3: 1, unitPrice: 1 }], invoice), []);
  assert.deepEqual(returnItemProblems([], invoice), ['returns.errors.NO_ITEMS']);
  assert.deepEqual(returnItemProblems([{ description: 'Teak', quantityM3: 3, unitPrice: 1 }], invoice), [
    'returns.errors.BAD_QUANTITY',
  ]);
});

test('analysis counts by category and customer and sums credit', () => {
  const cases: LedgerCase[] = [
    base,
    { ...base, id: 'c2', type: 'COMPLAINT', category: 'QUALITY', status: 'CLOSED', dueBy: '2026-12-05' },
    { ...base, id: 'c3', customerCode: 'B', category: 'QUALITY', status: 'OPEN', dueBy: '2026-12-01' },
  ];
  const a = analyseCases(cases, [note(10_000, 'APPROVED', 'c2'), note(5_000, 'PENDING', 'c1')], TODAY);
  assert.equal(a.total, 3);
  assert.equal(a.active, 2);
  assert.equal(a.late, 1);
  assert.equal(a.returns, 2);
  assert.equal(a.credited, 10_000);
  assert.equal(a.avgDaysToResolve, 4);
  assert.deepEqual(a.byCategory[0], { category: 'QUALITY', count: 2 });
  assert.deepEqual(a.byCustomer[0], { customerCode: 'A', count: 2, credited: 10_000 });
});
