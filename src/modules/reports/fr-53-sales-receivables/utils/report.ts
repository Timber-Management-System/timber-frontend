/**
 * FR-53 sales & receivables calculations (pure, no React, node-testable).
 *
 * Everything is derived from the shared customer ledger, so this report shows the same invoices,
 * balances and ageing as invoicing (FR-39) and credit control (FR-40).
 *   - Sales are invoices issued in the period, excluding VAT (drafts and void invoices are left out).
 *   - Receivables (outstanding, overdue, ageing) are a snapshot as of today, whatever the period.
 *
 * Relative `.ts` imports so `node --test` can run the tests without the Next.js path alias.
 */
import {
  AGEING_BUCKETS,
  ageingBucket,
  daysOverdue,
  invoiceBalance,
  invoiceCredited,
  invoiceDisplayStatus,
  invoicePaid,
  invoiceTotals,
  roundLkr,
  type AgeingBucket,
  type InvoiceDisplayStatus,
  type SalesLedger,
} from '../../../../shared/types/sales-ledger.ts';

export interface InvoiceRow {
  id: string;
  number: string;
  customerCode: string;
  customerName: string;
  orderRef?: string;
  species: string[];
  quantityM3: number;
  issueDate: string;
  dueDate: string;
  /** Excluding VAT. */
  net: number;
  /** Including VAT. */
  total: number;
  paid: number;
  credited: number;
  balance: number;
  daysOverdue: number;
  status: InvoiceDisplayStatus;
  bucket: AgeingBucket | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Issued invoices (not drafts or void), newest first. */
export function invoiceRows(ledger: SalesLedger, today: string): InvoiceRow[] {
  const nameOf = (code: string) => ledger.customers.find((c) => c.code === code)?.name ?? code;
  return ledger.invoices
    .filter((i) => i.status === 'ISSUED')
    .map((i) => {
      const { subtotal, total } = invoiceTotals(i);
      const balance = invoiceBalance(i, ledger);
      const days = balance > 0 ? daysOverdue(i.dueDate, today) : 0;
      return {
        id: i.id,
        number: i.number,
        customerCode: i.customerCode,
        customerName: nameOf(i.customerCode),
        orderRef: i.orderRef,
        species: [...new Set(i.lines.map((l) => l.species))],
        quantityM3: round2(i.lines.reduce((s, l) => s + l.quantityM3, 0)),
        issueDate: i.issueDate,
        dueDate: i.dueDate,
        net: subtotal,
        total,
        paid: invoicePaid(i.id, ledger.payments),
        credited: invoiceCredited(i.id, ledger.creditNotes),
        balance,
        daysOverdue: days,
        status: invoiceDisplayStatus(i, ledger, today),
        bucket: balance > 0 ? ageingBucket(days) : null,
      };
    })
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number));
}

export const issuedIn = (rows: InvoiceRow[], from: string, to: string) =>
  rows.filter((r) => r.issueDate >= from && r.issueDate <= to);

export interface SalesSummary {
  /** Invoiced in the period, excluding VAT. */
  sales: number;
  quantityM3: number;
  invoices: number;
  /** Cleared payments received in the period. */
  collected: number;
  /** Open balances today (all periods). */
  outstanding: number;
  overdue: number;
  openInvoices: number;
  overdueInvoices: number;
}

export function salesSummary(ledger: SalesLedger, rows: InvoiceRow[], from: string, to: string): SalesSummary {
  const inPeriod = issuedIn(rows, from, to);
  const open = rows.filter((r) => r.balance > 0);
  const late = open.filter((r) => r.daysOverdue > 0);
  return {
    sales: roundLkr(inPeriod.reduce((s, r) => s + r.net, 0)),
    quantityM3: round2(inPeriod.reduce((s, r) => s + r.quantityM3, 0)),
    invoices: inPeriod.length,
    collected: roundLkr(
      ledger.payments
        .filter((p) => p.status === 'CLEARED' && p.date >= from && p.date <= to)
        .reduce((s, p) => s + p.amount, 0),
    ),
    outstanding: roundLkr(open.reduce((s, r) => s + r.balance, 0)),
    overdue: roundLkr(late.reduce((s, r) => s + r.balance, 0)),
    openInvoices: open.length,
    overdueInvoices: late.length,
  };
}

export interface TrendPoint {
  /** "YYYY-MM" */
  month: string;
  sales: number;
}

/** Sales (excl. VAT) per calendar month from `from` to `to`, months without sales included. */
export function monthlyTrend(rows: InvoiceRow[], from: string, to: string): TrendPoint[] {
  const points: TrendPoint[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  const end = to.slice(0, 7);
  for (let guard = 0; guard < 60; guard++) {
    const month = `${y}-${String(m).padStart(2, '0')}`;
    if (month > end) break;
    const sales = issuedIn(rows, from, to)
      .filter((r) => r.issueDate.startsWith(month))
      .reduce((s, r) => s + r.net, 0);
    points.push({ month, sales: roundLkr(sales) });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return points;
}

export type Dimension = 'product' | 'species' | 'customer';

export interface SalesGroup {
  key: string;
  label: string;
  /** Extra detail, e.g. the species and grade of a product. */
  detail?: string;
  quantityM3: number;
  sales: number;
  /** Average price per m³, excluding VAT. */
  pricePerM3: number;
  sharePct: number;
  invoices: number;
}

/** Sales in the period by product line, species or customer, largest first. */
export function salesBy(ledger: SalesLedger, rows: InvoiceRow[], dimension: Dimension): SalesGroup[] {
  const ids = new Set(rows.map((r) => r.id));
  const groups = new Map<string, Omit<SalesGroup, 'pricePerM3' | 'sharePct' | 'invoices'> & { inv: Set<string> }>();
  const nameOf = (code: string) => ledger.customers.find((c) => c.code === code)?.name ?? code;
  for (const invoice of ledger.invoices.filter((i) => ids.has(i.id))) {
    for (const line of invoice.lines) {
      const key =
        dimension === 'product'
          ? `${line.description}|${line.grade}`
          : dimension === 'species'
            ? line.species
            : invoice.customerCode;
      const g = groups.get(key) ?? {
        key,
        label: dimension === 'product' ? line.description : dimension === 'species' ? line.species : nameOf(key),
        detail:
          dimension === 'product' ? `${line.species} · ${line.grade}` : dimension === 'customer' ? key : undefined,
        quantityM3: 0,
        sales: 0,
        inv: new Set<string>(),
      };
      g.quantityM3 += line.quantityM3;
      g.sales += line.quantityM3 * line.unitPrice;
      g.inv.add(invoice.id);
      groups.set(key, g);
    }
  }
  const total = [...groups.values()].reduce((s, g) => s + g.sales, 0);
  return [...groups.values()]
    .map(({ inv, ...g }) => ({
      ...g,
      quantityM3: round2(g.quantityM3),
      sales: roundLkr(g.sales),
      pricePerM3: g.quantityM3 > 0 ? roundLkr(g.sales / g.quantityM3) : 0,
      sharePct: total > 0 ? Math.round((g.sales / total) * 1000) / 10 : 0,
      invoices: inv.size,
    }))
    .sort((a, b) => b.sales - a.sales);
}

export interface AgeingTotal {
  bucket: AgeingBucket;
  amount: number;
  invoices: number;
}

/** Open balances today by days overdue. */
export function ageingTotals(rows: InvoiceRow[]): AgeingTotal[] {
  return AGEING_BUCKETS.map((bucket) => {
    const inBucket = rows.filter((r) => r.bucket === bucket);
    return {
      bucket,
      amount: roundLkr(inBucket.reduce((s, r) => s + r.balance, 0)),
      invoices: inBucket.length,
    };
  });
}

export type InvoiceFilter = 'ALL' | 'OPEN' | 'OVERDUE' | 'PAID';

export function matchesFilter(row: InvoiceRow, filter: InvoiceFilter): boolean {
  if (filter === 'OPEN') return row.balance > 0;
  if (filter === 'OVERDUE') return row.status === 'OVERDUE';
  if (filter === 'PAID') return row.status === 'PAID';
  return true;
}
