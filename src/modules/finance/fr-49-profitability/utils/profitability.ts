/**
 * FR-49 profitability calculations (pure, no React). Revenue is the invoice value before VAT, less
 * approved credit notes (also before VAT). Cost is the m³ sold × the approved cost per m³ (FR-46)
 * for the site and species the timber came from (FR-33 traceability).
 */
import {
  invoiceCredited,
  invoiceTotals,
  roundLkr,
  type LedgerCreditNote,
  type LedgerInvoice,
} from '../../../../shared/types/sales-ledger.ts';
import { PERIODS, periodRange, type Period } from '../../../../shared/lib/period.ts';

export { PERIODS, type Period };

export type CostPart = 'TIMBER' | 'FELLING' | 'TRANSPORT' | 'SAWMILL' | 'OVERHEAD';
export const COST_PARTS: CostPart[] = ['TIMBER', 'FELLING', 'TRANSPORT', 'SAWMILL', 'OVERHEAD'];

export type Dimension = 'site' | 'product' | 'customer';

/** Approved cost per m³ (LKR) of timber from one site and species, split by where the money goes. */
export interface CostRate {
  site: string;
  species: string;
  parts: Record<CostPart, number>;
}

export interface MarginSettings {
  /** Margin % the business aims for (master data, S-28.7). */
  targetPct: number;
  /** Below this the line is flagged red. */
  floorPct: number;
  /** A row is amber only when it is more than this many points under its target. */
  warnWithinPts?: number;
  /** Species with a target of their own, by species name. */
  speciesTargets?: Record<string, number>;
}

/** One invoice line with its revenue and cost. */
export interface ProfitLine {
  invoiceId: string;
  invoiceNumber: string;
  issueDate: string;
  customerCode: string;
  customerName: string;
  species: string;
  grade: string;
  product: string;
  site: string;
  m3: number;
  revenue: number;
  cost: number;
  costParts: Record<CostPart, number>;
}

export interface ProfitRow {
  key: string;
  label: string;
  m3: number;
  revenue: number;
  cost: number;
  margin: number;
  marginPct: number;
  lines: number;
  /** Set when the whole row is one species (product rows), so that species' target applies. */
  species?: string;
}

const zeroParts = (): Record<CostPart, number> => ({ TIMBER: 0, FELLING: 0, TRANSPORT: 0, SAWMILL: 0, OVERHEAD: 0 });
export const costPerM3 = (rate: CostRate) => COST_PARTS.reduce((s, p) => s + rate.parts[p], 0);

/**
 * Turns issued invoices into profit lines. A credit note reduces each line of its invoice in
 * proportion to the line's value. `siteOf` says which site a line's timber came from.
 */
export function profitLines(
  invoices: LedgerInvoice[],
  creditNotes: LedgerCreditNote[],
  customerName: (code: string) => string,
  rates: CostRate[],
  siteOf: (invoice: LedgerInvoice, lineIndex: number) => string,
): ProfitLine[] {
  const out: ProfitLine[] = [];
  for (const invoice of invoices) {
    if (invoice.status !== 'ISSUED') continue;
    const { subtotal } = invoiceTotals(invoice);
    const creditExVat = invoiceCredited(invoice.id, creditNotes) / (1 + invoice.taxRate / 100);
    invoice.lines.forEach((line, i) => {
      const gross = line.quantityM3 * line.unitPrice;
      const share = subtotal > 0 ? gross / subtotal : 0;
      const site = siteOf(invoice, i);
      const rate = rates.find((r) => r.site === site && r.species === line.species);
      const costParts = zeroParts();
      for (const p of COST_PARTS) costParts[p] = roundLkr((rate?.parts[p] ?? 0) * line.quantityM3);
      out.push({
        invoiceId: invoice.id,
        invoiceNumber: invoice.number,
        issueDate: invoice.issueDate,
        customerCode: invoice.customerCode,
        customerName: customerName(invoice.customerCode),
        species: line.species,
        grade: line.grade,
        product: line.description,
        site,
        m3: line.quantityM3,
        revenue: roundLkr(gross - creditExVat * share),
        cost: COST_PARTS.reduce((s, p) => s + costParts[p], 0),
        costParts,
      });
    });
  }
  return out;
}

export function marginPct(revenue: number, cost: number): number {
  return revenue > 0 ? Math.round(((revenue - cost) / revenue) * 1000) / 10 : 0;
}

export function totals(lines: ProfitLine[]) {
  const revenue = roundLkr(lines.reduce((s, l) => s + l.revenue, 0));
  const cost = roundLkr(lines.reduce((s, l) => s + l.cost, 0));
  const m3 = Math.round(lines.reduce((s, l) => s + l.m3, 0) * 100) / 100;
  const parts = zeroParts();
  for (const l of lines) for (const p of COST_PARTS) parts[p] += l.costParts[p];
  return { revenue, cost, m3, margin: roundLkr(revenue - cost), marginPct: marginPct(revenue, cost), parts };
}

const KEYS: Record<Dimension, (l: ProfitLine) => [string, string]> = {
  site: (l) => [l.site, l.site],
  product: (l) => [`${l.species}|${l.product}|${l.grade}`, `${l.product} · ${l.grade}`],
  customer: (l) => [l.customerCode, l.customerName],
};

/** Groups lines by site, product or customer; lowest margin first, so problems are at the top. */
export function groupProfit(lines: ProfitLine[], by: Dimension): ProfitRow[] {
  const groups = new Map<string, { label: string; lines: ProfitLine[] }>();
  for (const l of lines) {
    const [key, label] = KEYS[by](l);
    const g = groups.get(key) ?? { label, lines: [] };
    g.lines.push(l);
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => {
      const t = totals(g.lines);
      return {
        key,
        label: g.label,
        m3: t.m3,
        revenue: t.revenue,
        cost: t.cost,
        margin: t.margin,
        marginPct: t.marginPct,
        lines: g.lines.length,
        species: by === 'product' ? g.lines[0].species : undefined,
      };
    })
    .sort((a, b) => a.marginPct - b.marginPct || b.revenue - a.revenue);
}

export type MarginTone = 'ok' | 'warn' | 'crit';
/** The margin a row should reach: its species' own target when it has one, else the company target. */
export function targetFor(s: MarginSettings, species?: string): number {
  return (species ? s.speciesTargets?.[species] : undefined) ?? s.targetPct;
}

export function marginTone(pct: number, s: MarginSettings, species?: string): MarginTone {
  if (pct < s.floorPct) return 'crit';
  if (pct < targetFor(s, species) - (s.warnWithinPts ?? 0)) return 'warn';
  return 'ok';
}

/** First day of the period that ends today (company dates, yyyy-MM-dd). */
export function periodStart(period: Period, today: string): string {
  return periodRange(period, today).from;
}

export function inPeriod(lines: ProfitLine[], period: Period, today: string): ProfitLine[] {
  const { from, to } = periodRange(period, today);
  return lines.filter((l) => l.issueDate >= from && l.issueDate <= to);
}
