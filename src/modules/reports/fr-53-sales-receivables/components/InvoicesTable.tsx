'use client';

/** FR-53 · Every issued invoice with what is paid and still owed, filterable; the filters are in the address. */
import Link from 'next/link';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { SelectField } from '@/shared/components/ui/SelectField';
import { formatDate, formatLkr } from '@/shared/lib/format';
import { AGEING_BUCKETS, type AgeingBucket } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { matchesFilter, type InvoiceFilter, type InvoiceRow } from '../utils/report';

import styles from './SalesReport.module.css';
import { customerHref, STATUS_TONE } from './status';

export const INVOICE_FILTERS: InvoiceFilter[] = ['ALL', 'OPEN', 'OVERDUE', 'PAID'];

export interface InvoiceFilters {
  q: string;
  status: InvoiceFilter;
  species: string;
  age: AgeingBucket | '';
}

export function filterInvoices(rows: InvoiceRow[], f: InvoiceFilters): InvoiceRow[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter(
    (r) =>
      matchesFilter(r, f.status) &&
      (!f.species || r.species.includes(f.species)) &&
      (!f.age || r.bucket === f.age) &&
      (!q || [r.number, r.customerName, r.customerCode, r.orderRef ?? ''].some((v) => v.toLowerCase().includes(q))),
  );
}

export function InvoicesTable({
  rows,
  all,
  filters,
  onChange,
  onClear,
  speciesOptions,
  hideCustomer,
}: {
  rows: InvoiceRow[];
  all: number;
  filters: InvoiceFilters;
  onChange: (patch: Partial<InvoiceFilters>) => void;
  onClear: () => void;
  speciesOptions: string[];
  hideCustomer?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const lkr = (n: number) => formatLkr(n, locale);
  const activeCount = [filters.q, filters.status !== 'ALL', filters.species, filters.age].filter(Boolean).length;
  const sum = (k: 'total' | 'paid' | 'balance') => rows.reduce((s, r) => s + r[k], 0);

  return (
    <>
      <FilterBar
        search={{
          label: t('salesReport.filter.search'),
          value: filters.q,
          onChange: (q) => onChange({ q }),
          placeholder: t('salesReport.filter.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={activeCount ? onClear : undefined}
        summary={t('salesReport.invoices.showing', { count: rows.length, total: all })}
      >
        <SelectField
          label={t('salesReport.filter.status')}
          value={filters.status}
          onChange={(e) => onChange({ status: e.target.value as InvoiceFilter })}
          options={INVOICE_FILTERS.map((s) => ({ value: s, label: t(`salesReport.filter.${s}`) }))}
        />
        <SelectField
          label={t('salesReport.col.species')}
          value={filters.species}
          onChange={(e) => onChange({ species: e.target.value })}
          placeholder={t('common.all')}
          options={speciesOptions.map((s) => ({ value: s, label: s }))}
        />
        <SelectField
          label={t('salesReport.filter.age')}
          value={filters.age}
          onChange={(e) => onChange({ age: e.target.value as AgeingBucket | '' })}
          placeholder={t('common.all')}
          options={AGEING_BUCKETS.map((b) => ({ value: b, label: t(`salesReport.bucket.${b}`) }))}
        />
      </FilterBar>

      <DataTable
        caption={t('salesReport.invoices.title')}
        minWidth={hideCustomer ? 720 : 860}
        empty={
          <EmptyState
            icon="file"
            title={activeCount ? t('ui.noMatch') : t('salesReport.invoices.empty')}
            text={activeCount ? t('ui.noMatchHint') : undefined}
            action={
              activeCount ? (
                <Button variant="secondary" onClick={onClear}>
                  {t('ui.clearFilters')}
                </Button>
              ) : undefined
            }
          />
        }
      >
        <thead>
          <tr>
            <th scope="col">{t('salesReport.col.invoice')}</th>
            {!hideCustomer && <th scope="col">{t('salesReport.col.customer')}</th>}
            <th scope="col">{t('salesReport.col.issued')}</th>
            <th scope="col">{t('salesReport.col.due')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('salesReport.col.total')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('salesReport.col.paid')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('salesReport.col.balance')}
            </th>
            <th scope="col">{t('salesReport.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={r.status === 'OVERDUE' ? (r.daysOverdue > 60 ? tableStyles.rowCrit : tableStyles.rowWarn) : undefined}
            >
              <td>
                <span className={`${tableStyles.mono} ${tableStyles.strong}`}>{r.number}</span>
                <span className={tableStyles.sub}>
                  {[r.orderRef, r.species.join(', ')].filter(Boolean).join(' · ')}
                </span>
              </td>
              {!hideCustomer && (
                <td>
                  <Link href={customerHref(r.customerCode)} className={styles.link}>
                    {r.customerName}
                  </Link>
                  <span className={`${tableStyles.sub} ${tableStyles.mono}`}>{r.customerCode}</span>
                </td>
              )}
              <td>{formatDate(r.issueDate, locale)}</td>
              <td>
                {formatDate(r.dueDate, locale)}
                {r.daysOverdue > 0 && (
                  <span className={tableStyles.sub}>{t('salesReport.daysLate', { days: r.daysOverdue })}</span>
                )}
              </td>
              <td className={tableStyles.num}>{lkr(r.total)}</td>
              <td className={tableStyles.num}>
                {lkr(r.paid)}
                {r.credited > 0 && (
                  <span className={tableStyles.sub}>{t('salesReport.credited', { amount: lkr(r.credited) })}</span>
                )}
              </td>
              <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(r.balance)}</td>
              <td>
                <Badge tone={STATUS_TONE[r.status]}>{t(`salesReport.status.${r.status}`)}</Badge>
              </td>
            </tr>
          ))}
        </tbody>
        {rows.length > 1 && (
          <tfoot>
            <tr>
              <td colSpan={hideCustomer ? 3 : 4}>{t('salesReport.totalShown')}</td>
              <td className={tableStyles.num}>{lkr(sum('total'))}</td>
              <td className={tableStyles.num}>{lkr(sum('paid'))}</td>
              <td className={tableStyles.num}>{lkr(sum('balance'))}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </DataTable>
    </>
  );
}
