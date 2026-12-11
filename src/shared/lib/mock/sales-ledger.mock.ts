/**
 * Mock customer ledger for FR-39 / FR-40 / FR-41 / FR-42 while NEXT_PUBLIC_USE_MOCK_API=true.
 * Import it only from a module's `api/` files. Customer codes and names match FR-35; dates are
 * relative to today so overdue invoices stay overdue in every demo.
 *
 * Kept in localStorage (no personal IDs or secrets): clear `tms-mock:sales-ledger-v1` to reset.
 */
import { addDays, companyToday } from '@/shared/lib/dates';
import { readMock, writeMock } from '@/shared/lib/mock-store';
import type {
  InvoiceLine,
  LedgerCase,
  LedgerCustomer,
  LedgerInvoice,
  LedgerOrder,
  LedgerPayment,
  SalesLedger,
} from '@/shared/types/sales-ledger';

const KEY = 'sales-ledger-v2'; // v2: staff names match the demo accounts
export const VAT_RATE = 18;

const teak = (m3: number, grade = 'A'): InvoiceLine => ({
  description: 'Teak sawn timber 2" × 6"',
  species: 'Teak',
  grade,
  quantityM3: m3,
  unitPrice: 250_000,
});
const mahogany = (m3: number, grade = 'A'): InvoiceLine => ({
  description: 'Mahogany planks 1" × 8"',
  species: 'Mahogany',
  grade,
  quantityM3: m3,
  unitPrice: 180_000,
});
const jak = (m3: number): InvoiceLine => ({
  description: 'Jak beams 4" × 4"',
  species: 'Jak',
  grade: 'B',
  quantityM3: m3,
  unitPrice: 140_000,
});

function seed(): SalesLedger {
  const today = companyToday();
  const d = (days: number) => addDays(today, days);
  const at = (days: number, time = '10:15') => `${d(days)}T${time}:00+05:30`;

  const customers: LedgerCustomer[] = [
    {
      code: 'CUS-001',
      name: 'Evergreen Builders',
      type: 'Contractor',
      creditLimit: 2_500_000,
      paymentTermsDays: 30,
      onHold: false,
      contactName: 'Ruwan Perera',
      contactEmail: 'accounts@evergreen.lk',
      phone: '+94 11 255 0101',
      portalAccess: 'INVITED',
      portalInvitedAt: at(-3),
    },
    {
      code: 'CUS-002',
      name: 'Oakwood Timber Co.',
      type: 'Wholesaler',
      creditLimit: 5_000_000,
      paymentTermsDays: 30,
      onHold: false,
      contactName: 'Dilshan Fernando',
      contactEmail: 'finance@oakwood.lk',
      phone: '+94 11 278 4410',
      portalAccess: 'ACTIVE',
    },
    {
      code: 'CUS-003',
      name: 'Northstar Furniture',
      type: 'Manufacturer',
      creditLimit: 1_500_000,
      paymentTermsDays: 30,
      onHold: false,
      contactName: 'Shanika Silva',
      contactEmail: 'purchasing@northstar.lk',
      phone: '+94 81 222 3344',
      portalAccess: 'NONE',
    },
    {
      code: 'CUS-004',
      name: 'Cedar Creek Supplies',
      type: 'Retailer',
      creditLimit: 0,
      paymentTermsDays: 0,
      onHold: false,
      contactName: 'Mohamed Rizwan',
      contactEmail: 'cedarcreek@mail.lk',
      phone: '+94 77 312 9090',
      portalAccess: 'NONE',
    },
    {
      code: 'CUS-005',
      name: 'Pinecrest Construction',
      type: 'Contractor',
      creditLimit: 1_000_000,
      paymentTermsDays: 45,
      onHold: true,
      holdReason: 'Invoice over 60 days overdue',
      contactName: 'Kavindu Jayasuriya',
      contactEmail: 'pay@pinecrest.lk',
      phone: '+94 91 223 4567',
      portalAccess: 'NONE',
    },
    {
      code: 'CUS-006',
      name: 'Valley Woodworks',
      type: 'Manufacturer',
      creditLimit: 750_000,
      paymentTermsDays: 30,
      onHold: false,
      contactName: 'Tharushi Wickrama',
      contactEmail: 'office@valleywood.lk',
      phone: '+94 37 222 8811',
      portalAccess: 'NONE',
    },
    {
      code: 'CUS-009',
      name: 'ABC Builders (Pvt) Ltd',
      type: 'Contractor',
      creditLimit: 3_000_000,
      paymentTermsDays: 30,
      onHold: false,
      contactName: 'Kamal Fernando',
      contactEmail: 'customer@abcbuilders.lk',
      phone: '+94 77 400 0016',
      portalAccess: 'ACTIVE',
    },
  ];

  const inv = (
    n: string,
    customerCode: string,
    issued: number,
    terms: number,
    lines: InvoiceLine[],
    extra: Partial<LedgerInvoice> = {},
  ): LedgerInvoice => ({
    id: `inv-${n}`,
    number: `INV-${new Date().getFullYear()}-${n}`,
    customerCode,
    issueDate: d(issued),
    dueDate: d(issued + terms),
    lines,
    taxRate: VAT_RATE,
    status: 'ISSUED',
    createdBy: 'Amali Jayasinghe',
    ...extra,
  });

  const invoices: LedgerInvoice[] = [
    inv('0188', 'CUS-002', -75, 30, [teak(4), mahogany(1)], { orderRef: 'SO-2026-0161', dispatchRef: 'DSP-2026-0070' }),
    inv('0214', 'CUS-001', -67, 30, [teak(1)], { orderRef: 'SO-2026-0168', dispatchRef: 'DSP-2026-0075' }),
    inv('0248', 'CUS-003', -40, 30, [mahogany(3), teak(0.24)], {
      orderRef: 'SO-2026-0172',
      dispatchRef: 'DSP-2026-0079',
    }),
    inv('0262', 'CUS-009', -20, 30, [teak(4.8)], { orderRef: 'SO-2026-0182', dispatchRef: 'DSP-2026-0084' }),
    inv('0271', 'CUS-005', -110, 45, [jak(2.5)], { orderRef: 'SO-2026-0158', dispatchRef: 'DSP-2026-0066' }),
    inv('0280', 'CUS-002', -12, 30, [teak(6), mahogany(1.67)], {
      orderRef: 'SO-2026-0180',
      dispatchRef: 'DSP-2026-0087',
    }),
    inv('0289', 'CUS-009', -5, 30, [teak(3)], { orderRef: 'SO-2026-0181', dispatchRef: 'DSP-2026-0090' }),
    inv('0296', 'CUS-006', -3, 30, [jak(1.07)], { orderRef: 'SO-2026-0179', dispatchRef: 'DSP-2026-0089' }),
    inv('0301', 'CUS-001', 0, 30, [teak(2)], { orderRef: 'SO-2026-0183', status: 'DRAFT' }),
  ];

  const pay = (
    n: string,
    customerCode: string,
    days: number,
    amount: number,
    method: LedgerPayment['method'],
    allocations: LedgerPayment['allocations'],
    extra: Partial<LedgerPayment> = {},
  ): LedgerPayment => ({
    id: `rct-${n}`,
    receiptNo: `RCT-${new Date().getFullYear()}-${n}`,
    customerCode,
    date: d(days),
    amount,
    method,
    allocations,
    status: 'CLEARED',
    recordedBy: 'Tharindu Gunawardena',
    recordedAt: at(days, '11:40'),
    ...extra,
  });

  const payments: LedgerPayment[] = [
    pay('0101', 'CUS-002', -50, 1_392_400, 'BANK_TRANSFER', [{ invoiceId: 'inv-0188', amount: 1_392_400 }], {
      reference: 'BOC-TT-55812',
    }),
    pay('0112', 'CUS-003', -15, 300_000, 'CHEQUE', [{ invoiceId: 'inv-0248', amount: 300_000 }], {
      reference: 'HNB 004512',
    }),
    pay('0120', 'CUS-009', -8, 500_000, 'BANK_TRANSFER', [{ invoiceId: 'inv-0262', amount: 500_000 }], {
      reference: 'COM-IB-77120',
    }),
    pay('0124', 'CUS-006', -2, 176_764, 'CASH', [{ invoiceId: 'inv-0296', amount: 176_764 }]),
    pay('0125', 'CUS-003', -1, 200_000, 'CHEQUE', [{ invoiceId: 'inv-0248', amount: 200_000 }], {
      reference: 'HNB 004530',
      status: 'PENDING_CLEARANCE',
    }),
  ];

  const orders: LedgerOrder[] = [
    {
      ref: 'SO-2026-0184',
      customerCode: 'CUS-009',
      date: d(-2),
      summary: 'Teak sawn timber 2" × 6", Grade A',
      quantityM3: 4.5,
      amount: 1_327_500,
      status: 'IN_PRODUCTION',
      expectedDate: d(6),
      deliveries: [],
    },
    {
      ref: 'SO-2026-0183',
      customerCode: 'CUS-001',
      date: d(-4),
      summary: 'Teak sawn timber 2" × 6", Grade A',
      quantityM3: 2,
      amount: 590_000,
      status: 'READY',
      expectedDate: d(1),
      deliveries: [],
    },
    {
      ref: 'SO-2026-0181',
      customerCode: 'CUS-009',
      date: d(-9),
      summary: 'Teak sawn timber 2" × 6", Grade A',
      quantityM3: 3,
      amount: 885_000,
      status: 'DISPATCHED',
      invoiceId: 'inv-0289',
      deliveries: [
        {
          noteNo: 'DN-2026-0091',
          date: d(0),
          vehicle: 'WP LK-4521',
          driver: 'Sunil Rathnayake',
          status: 'IN_TRANSIT',
          quantityM3: 3,
        },
      ],
    },
    {
      ref: 'SO-2026-0182',
      customerCode: 'CUS-009',
      date: d(-24),
      summary: 'Teak sawn timber 2" × 6", Grade A',
      quantityM3: 4.8,
      amount: 1_416_000,
      status: 'DELIVERED',
      invoiceId: 'inv-0262',
      deliveries: [
        {
          noteNo: 'DN-2026-0084',
          date: d(-21),
          vehicle: 'WP LK-4521',
          driver: 'Sunil Rathnayake',
          status: 'DELIVERED',
          quantityM3: 3,
          receivedBy: 'Kamal Fernando',
        },
        {
          noteNo: 'DN-2026-0086',
          date: d(-19),
          vehicle: 'WP LB-1180',
          driver: 'Ajith Kumara',
          status: 'DELIVERED',
          quantityM3: 1.8,
          receivedBy: 'Kamal Fernando',
        },
      ],
    },
    {
      ref: 'SO-2026-0180',
      customerCode: 'CUS-002',
      date: d(-15),
      summary: 'Teak and mahogany, mixed grades',
      quantityM3: 7.67,
      amount: 2_124_708,
      status: 'DELIVERED',
      invoiceId: 'inv-0280',
      deliveries: [
        {
          noteNo: 'DN-2026-0087',
          date: d(-12),
          vehicle: 'WP LB-1180',
          driver: 'Ajith Kumara',
          status: 'DELIVERED',
          quantityM3: 7.67,
          receivedBy: 'Dilshan Fernando',
        },
      ],
    },
  ];

  const cases: LedgerCase[] = [
    {
      id: 'case-031',
      ref: 'RC-2026-031',
      type: 'RETURN',
      customerCode: 'CUS-002',
      invoiceId: 'inv-0280',
      orderRef: 'SO-2026-0180',
      raisedAt: at(-6),
      dueBy: d(1),
      channel: 'PHONE',
      category: 'WRONG_SIZE',
      description: '12 mahogany planks delivered as 1" × 6" instead of 1" × 8".',
      items: [{ description: 'Mahogany planks 1" × 8"', quantityM3: 0.42, unitPrice: 180_000 }],
      status: 'AWAITING_APPROVAL',
      assignedTo: 'Amali Jayasinghe',
      inspection: {
        acceptedM3: 0.42,
        condition: 'REGRADE',
        notes: 'Sound timber, wrong cut. Re-grade to 1" × 6" stock.',
        inspectedBy: 'Dilini Fernando',
        inspectedAt: at(-3),
      },
      resolution: {
        type: 'CREDIT_NOTE',
        amount: 89_208,
        creditNoteId: 'cn-012',
        note: 'Full credit for the returned planks.',
        requestedBy: 'Amali Jayasinghe',
        status: 'PENDING',
      },
      messages: [
        {
          at: at(-6),
          by: 'Dilshan Fernando',
          text: 'Twelve planks are the wrong width. Please collect them.',
          external: true,
        },
        {
          at: at(-5),
          by: 'Amali Jayasinghe',
          text: 'Sorry about this. Our truck will collect them on the next delivery.',
          external: true,
        },
      ],
    },
    {
      id: 'case-033',
      ref: 'RC-2026-033',
      type: 'COMPLAINT',
      customerCode: 'CUS-009',
      invoiceId: 'inv-0262',
      orderRef: 'SO-2026-0182',
      raisedAt: at(-2),
      dueBy: d(5),
      channel: 'PORTAL',
      category: 'QUALITY',
      description: 'Some teak planks have surface cracks on one end.',
      items: [{ description: 'Teak sawn timber 2" × 6"', quantityM3: 0.3, unitPrice: 250_000 }],
      status: 'INSPECTION',
      assignedTo: 'Amali Jayasinghe',
      messages: [
        { at: at(-2), by: 'Kamal Fernando', text: 'Photos sent by email. About 10 planks affected.', external: true },
      ],
    },
    {
      id: 'case-028',
      ref: 'RC-2026-028',
      type: 'COMPLAINT',
      customerCode: 'CUS-001',
      invoiceId: 'inv-0214',
      orderRef: 'SO-2026-0168',
      raisedAt: at(-30),
      dueBy: d(-23),
      channel: 'EMAIL',
      category: 'LATE_DELIVERY',
      description: 'Delivery arrived two days after the agreed date.',
      items: [],
      status: 'CLOSED',
      assignedTo: 'Amali Jayasinghe',
      resolution: {
        type: 'NO_ACTION',
        amount: 0,
        note: 'Apologised; delay was due to a permit check at the checkpoint.',
        requestedBy: 'Amali Jayasinghe',
        status: 'APPROVED',
        decidedBy: 'Amali Jayasinghe',
      },
      messages: [],
    },
  ];

  return {
    customers,
    invoices,
    payments,
    creditNotes: [
      {
        id: 'cn-012',
        number: `CN-${new Date().getFullYear()}-012`,
        customerCode: 'CUS-002',
        invoiceId: 'inv-0280',
        caseId: 'case-031',
        amount: 89_208,
        reason: 'Return RC-2026-031: wrong size',
        status: 'PENDING',
        requestedBy: 'Amali Jayasinghe',
        createdAt: at(-3),
      },
      {
        id: 'cn-009',
        number: `CN-${new Date().getFullYear()}-009`,
        customerCode: 'CUS-003',
        invoiceId: 'inv-0248',
        amount: 20_000,
        reason: 'Price correction agreed with customer',
        status: 'APPROVED',
        requestedBy: 'Amali Jayasinghe',
        decidedBy: 'Tharindu Gunawardena',
        createdAt: at(-20),
      },
    ],
    orders,
    overrides: [
      {
        id: 'co-007',
        customerCode: 'CUS-001',
        orderRef: 'SO-2026-0183',
        amount: 590_000,
        reason: 'Long-standing customer; INV-0214 payment promised this week.',
        status: 'PENDING',
        requestedBy: 'Amali Jayasinghe',
        requestedAt: at(-1),
      },
    ],
    cases,
  };
}

export function readLedger(): SalesLedger {
  return readMock(KEY, seed);
}

export function writeLedger(ledger: SalesLedger): void {
  writeMock(KEY, ledger);
}

/** Read, change and save in one step; returns what `change` returns. */
export function updateLedger<T>(change: (ledger: SalesLedger) => T): T {
  const ledger = readLedger();
  const result = change(ledger);
  writeLedger(ledger);
  return result;
}

/** Next number in a series, e.g. nextNumber(['INV-2026-0301'], 'INV') → 'INV-2026-0302'. */
export function nextNumber(existing: string[], prefix: string, width = 4): string {
  const year = new Date().getFullYear();
  const max = existing
    .map((n) => Number(n.split('-').pop()))
    .filter(Number.isFinite)
    .reduce((a, b) => Math.max(a, b), 0);
  return `${prefix}-${year}-${String(max + 1).padStart(width, '0')}`;
}
