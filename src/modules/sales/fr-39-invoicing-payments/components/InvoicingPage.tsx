'use client';

/**
 * FR-39 Invoices & payments (S-08.19 Invoices list, S-08.20 Payments & receipts list).
 *
 *   Invoices tab:  Create invoice (from a ready / dispatched order) → draft → issue → record payment
 *   Payments tab:  every receipt; cheques wait for clearance before they reduce the balance
 *
 * Sales Officers and Accountants create invoices and record payments (sequence diagrams H and J).
 * Only Accountants (invoices-payments "A") void invoices; clearing cheques needs "U".
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr } from '@/shared/lib/format';
import {
  invoiceBalance,
  invoiceDisplayStatus,
  invoicePaid,
  invoiceTotals,
  type InvoiceDisplayStatus,
  type LedgerInvoice,
  type LedgerPayment,
} from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { issueInvoice, setChequeStatus, voidInvoice } from '../api/invoicing.api';
import { useInvoicing } from '../hooks/useInvoicing';

import { CreateInvoiceDialog } from './CreateInvoiceDialog';
import styles from './Invoicing.module.css';
import { RecordPaymentDialog } from './RecordPaymentDialog';
import { INVOICE_TONE, invoiceHref, PAYMENT_TONE, receiptHref } from './status';

type Tab = 'invoices' | 'payments';
type InvoiceFilter = 'ALL' | 'UNPAID' | 'OVERDUE' | 'PAID' | 'DRAFT';
type Popup =
  | { kind: 'create' }
  | { kind: 'pay'; customerCode?: string; invoiceId?: string }
  | { kind: 'issue' | 'void'; invoice: LedgerInvoice }
  | { kind: 'clear' | 'bounce'; payment: LedgerPayment }
  | null;

export function InvoicingPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const router = useRouter();
  const { data, loading, error, reload } = useInvoicing();
  // Sales Officers raise invoices for their orders; Accountants do both (diagrams H and J).
  const canCreateFinance = usePermission('invoices-payments', 'C');
  const canCreateSales = usePermission('customers-sales', 'C');
  const canCreate = canCreateFinance || canCreateSales;
  const canUpdate = usePermission('invoices-payments', 'U');
  const canApprove = usePermission('invoices-payments', 'A');

  const [tab, setTab] = useState<Tab>('invoices');
  const [filter, setFilter] = useState<InvoiceFilter>('ALL');
  const [query, setQuery] = useState('');
  const [customer, setCustomer] = useState('');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const lkr = (n: number) => formatLkr(n, locale);
  const nameOf = (code: string) => data?.customers.find((c) => c.code === code)?.name ?? code;

  const invoices = useMemo(() => {
    if (!data) return [];
    return data.invoices.map((invoice) => ({
      invoice,
      ...invoiceTotals(invoice),
      paid: invoicePaid(invoice.id, data.payments),
      balance: invoiceBalance(invoice, data),
      status: invoiceDisplayStatus(invoice, data, today),
    }));
  }, [data, today]);

  const inFilter = (s: InvoiceDisplayStatus, f: InvoiceFilter) =>
    f === 'ALL' ? s !== 'VOID' : f === 'UNPAID' ? ['UNPAID', 'PART_PAID', 'OVERDUE'].includes(s) : s === f;
  const q = query.trim().toLowerCase();
  const matches = (code: string, ...texts: (string | undefined)[]) =>
    (!customer || code === customer) && (!q || [nameOf(code), ...texts].some((v) => v?.toLowerCase().includes(q)));

  const shownInvoices = invoices.filter(
    (r) => inFilter(r.status, filter) && matches(r.invoice.customerCode, r.invoice.number, r.invoice.orderRef),
  );
  const shownPayments = (data?.payments ?? []).filter((p) =>
    matches(
      p.customerCode,
      p.receiptNo,
      p.reference,
      ...p.allocations.map((a) => data?.invoices.find((i) => i.id === a.invoiceId)?.number),
    ),
  );

  const outstanding = invoices.reduce((s, r) => s + r.balance, 0);
  const overdue = invoices.filter((r) => r.status === 'OVERDUE');
  const month = today.slice(0, 7);
  const receivedThisMonth = (data?.payments ?? [])
    .filter((p) => p.status === 'CLEARED' && p.date.startsWith(month))
    .reduce((s, p) => s + p.amount, 0);
  const pendingCheques = (data?.payments ?? []).filter((p) => p.status === 'PENDING_CLEARANCE');

  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };
  const close = () => setPopup(null);
  const done = (text: string) => {
    setMessage(text);
    reload();
  };

  function invoiceActions(r: (typeof invoices)[number]): RowMenuItem[] {
    const items: RowMenuItem[] = [
      { label: t('invoicing.openInvoice'), icon: 'eye', onSelect: () => router.push(invoiceHref(r.invoice.id)) },
    ];
    if (canCreate && r.invoice.status === 'DRAFT') {
      items.push({
        label: t('invoicing.issue.action'),
        icon: 'check',
        onSelect: () => open({ kind: 'issue', invoice: r.invoice }),
      });
    }
    if (canCreate && r.balance > 0) {
      items.push({
        label: t('invoicing.recordPayment'),
        icon: 'wallet',
        onSelect: () => open({ kind: 'pay', customerCode: r.invoice.customerCode, invoiceId: r.invoice.id }),
      });
    }
    if (canApprove && r.invoice.status !== 'VOID' && r.paid === 0) {
      items.push({
        label: t('invoicing.void.action'),
        icon: 'blocked',
        danger: true,
        onSelect: () => open({ kind: 'void', invoice: r.invoice }),
      });
    }
    return items;
  }

  function paymentActions(p: LedgerPayment): RowMenuItem[] {
    const items: RowMenuItem[] = [
      { label: t('invoicing.openReceipt'), icon: 'eye', onSelect: () => router.push(receiptHref(p.id)) },
    ];
    if (canUpdate && p.status === 'PENDING_CLEARANCE') {
      items.push(
        { label: t('invoicing.cheque.clear'), icon: 'check', onSelect: () => open({ kind: 'clear', payment: p }) },
        {
          label: t('invoicing.cheque.bounce'),
          icon: 'blocked',
          danger: true,
          onSelect: () => open({ kind: 'bounce', payment: p }),
        },
      );
    }
    return items;
  }

  const clearFilters = () => {
    setQuery('');
    setCustomer('');
    setFilter('ALL');
  };

  const count = (f: InvoiceFilter) => invoices.filter((r) => inFilter(r.status, f)).length;

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('invoicing.breadcrumb'), href: '/sales/customers' }, { label: t('invoicing.title') }]}
        title={t('invoicing.title')}
        description={t('invoicing.description')}
        actions={
          canCreate && (
            <>
              <Button variant="secondary" leftIcon={<Icon name="wallet" />} onClick={() => open({ kind: 'pay' })}>
                {t('invoicing.recordPayment')}
              </Button>
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
                {t('invoicing.create')}
              </Button>
            </>
          )
        }
      />

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'out',
            label: t('invoicing.kpi.outstanding'),
            value: formatLkr(outstanding, locale, { compact: true }),
            hint: t('invoicing.kpi.outstandingHint', { count: count('UNPAID') }),
          },
          {
            id: 'overdue',
            label: t('invoicing.kpi.overdue'),
            value: formatLkr(
              overdue.reduce((s, r) => s + r.balance, 0),
              locale,
              { compact: true },
            ),
            hint: t('invoicing.kpi.overdueHint', { count: overdue.length }),
            tone: overdue.length ? 'crit' : 'ok',
            onClick: () => {
              setTab('invoices');
              setFilter((f) => (f === 'OVERDUE' ? 'ALL' : 'OVERDUE'));
            },
            active: tab === 'invoices' && filter === 'OVERDUE',
          },
          {
            id: 'received',
            label: t('invoicing.kpi.received'),
            value: formatLkr(receivedThisMonth, locale, { compact: true }),
            tone: 'ok',
          },
          {
            id: 'cheques',
            label: t('invoicing.kpi.cheques'),
            value: pendingCheques.length,
            hint: formatLkr(
              pendingCheques.reduce((s, p) => s + p.amount, 0),
              locale,
              { compact: true },
            ),
            tone: pendingCheques.length ? 'warn' : 'neutral',
            onClick: () => setTab('payments'),
          },
        ]}
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <Tabs
        label={t('ui.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'invoices', label: t('invoicing.tabs.invoices'), count: count('ALL') },
          { id: 'payments', label: t('invoicing.tabs.payments'), count: data?.payments.length },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: query,
          onChange: setQuery,
          placeholder: t(tab === 'invoices' ? 'invoicing.searchInvoices' : 'invoicing.searchPayments'),
        }}
        onClear={query || customer || filter !== 'ALL' ? clearFilters : undefined}
        clearLabel={t('ui.clearFilters')}
        summary={
          data &&
          (tab === 'invoices'
            ? t('ui.showing', { count: shownInvoices.length, total: count('ALL') })
            : t('ui.showing', { count: shownPayments.length, total: data.payments.length }))
        }
      >
        {tab === 'invoices' && (
          <SelectField
            label={t('invoicing.field.status')}
            value={filter}
            onChange={(e) => setFilter(e.target.value as InvoiceFilter)}
            options={(['ALL', 'UNPAID', 'OVERDUE', 'PAID', 'DRAFT'] as InvoiceFilter[]).map((f) => ({
              value: f,
              label: `${t(`invoicing.filter.${f}`)} (${count(f)})`,
            }))}
          />
        )}
        <SelectField
          label={t('invoicing.field.customer')}
          value={customer}
          placeholder={t('common.all')}
          onChange={(e) => setCustomer(e.target.value)}
          options={(data?.customers ?? []).map((c) => ({ value: c.code, label: c.name }))}
        />
      </FilterBar>

      {loading && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data &&
        tab === 'invoices' &&
        (shownInvoices.length === 0 ? (
          <EmptyState icon="file" title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
        ) : (
          <DataTable caption={t('invoicing.tabs.invoices')} minWidth={1000}>
            <thead>
              <tr>
                <th scope="col">{t('invoicing.field.invoice')}</th>
                <th scope="col">{t('invoicing.field.customer')}</th>
                <th scope="col">{t('invoicing.field.date')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('invoicing.field.total')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('invoicing.field.paid')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('invoicing.field.balance')}
                </th>
                <th scope="col">{t('invoicing.field.due')}</th>
                <th scope="col">{t('invoicing.field.status')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownInvoices.map((r) => (
                <tr key={r.invoice.id} className={r.status === 'OVERDUE' ? tableStyles.rowCrit : undefined}>
                  <td>
                    <Link className={tableStyles.ref} href={invoiceHref(r.invoice.id)}>
                      {r.invoice.number}
                    </Link>
                    <span className={tableStyles.sub}>{r.invoice.orderRef ?? '—'}</span>
                  </td>
                  <td className={tableStyles.strong}>{nameOf(r.invoice.customerCode)}</td>
                  <td>{formatDate(r.invoice.issueDate, locale)}</td>
                  <td className={tableStyles.num}>{lkr(r.total)}</td>
                  <td className={tableStyles.num}>{lkr(r.paid)}</td>
                  <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(r.balance)}</td>
                  <td>{r.invoice.status === 'ISSUED' ? formatDate(r.invoice.dueDate, locale) : '—'}</td>
                  <td>
                    <Badge tone={INVOICE_TONE[r.status]}>{t(`invoicing.status.${r.status}`)}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: r.invoice.number })} items={invoiceActions(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      {data &&
        tab === 'payments' &&
        (shownPayments.length === 0 ? (
          <EmptyState icon="wallet" title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
        ) : (
          <DataTable caption={t('invoicing.tabs.payments')} minWidth={960}>
            <thead>
              <tr>
                <th scope="col">{t('invoicing.field.receipt')}</th>
                <th scope="col">{t('invoicing.field.customer')}</th>
                <th scope="col">{t('invoicing.field.date')}</th>
                <th scope="col">{t('invoicing.field.method')}</th>
                <th scope="col">{t('invoicing.field.allocatedTo')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('invoicing.field.amount')}
                </th>
                <th scope="col">{t('invoicing.field.status')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownPayments.map((p) => (
                <tr
                  key={p.id}
                  className={
                    p.status === 'BOUNCED'
                      ? tableStyles.rowCrit
                      : p.status === 'PENDING_CLEARANCE'
                        ? tableStyles.rowWarn
                        : undefined
                  }
                >
                  <td>
                    <Link className={tableStyles.ref} href={receiptHref(p.id)}>
                      {p.receiptNo}
                    </Link>
                  </td>
                  <td className={tableStyles.strong}>{nameOf(p.customerCode)}</td>
                  <td>{formatDate(p.date, locale)}</td>
                  <td>
                    {t(`invoicing.method.${p.method}`)}
                    {p.reference && <span className={tableStyles.sub}>{p.reference}</span>}
                  </td>
                  <td className={tableStyles.mono}>
                    {p.allocations.map((a) => data.invoices.find((i) => i.id === a.invoiceId)?.number).join(', ') ||
                      t('invoicing.onAccount')}
                  </td>
                  <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(p.amount)}</td>
                  <td>
                    <Badge tone={PAYMENT_TONE[p.status]}>{t(`invoicing.paymentStatus.${p.status}`)}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: p.receiptNo })} items={paymentActions(p)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      <p className={styles.rule}>{t('invoicing.ruleNote')}</p>

      {popup?.kind === 'create' && data && (
        <CreateInvoiceDialog
          ledger={data}
          onClose={close}
          onSaved={(invoice) =>
            done(t(invoice.status === 'DRAFT' ? 'invoicing.draftMsg' : 'invoicing.issuedMsg', { ref: invoice.number }))
          }
        />
      )}
      {popup?.kind === 'pay' && data && (
        <RecordPaymentDialog
          ledger={data}
          customerCode={popup.customerCode}
          invoiceId={popup.invoiceId}
          onClose={close}
          onSaved={(p) =>
            done(
              t(p.status === 'PENDING_CLEARANCE' ? 'invoicing.chequeSavedMsg' : 'invoicing.paymentSavedMsg', {
                ref: p.receiptNo,
                amount: lkr(p.amount),
              }),
            )
          }
        />
      )}
      {popup?.kind === 'issue' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('invoicing.issue.title', { ref: popup.invoice.number })}
          description={t('invoicing.issue.text')}
          confirmLabel={t('invoicing.issue.action')}
          onConfirm={async () => {
            const invoice = await issueInvoice(popup.invoice.id);
            done(t('invoicing.issuedMsg', { ref: invoice.number }));
          }}
        />
      )}
      {popup?.kind === 'void' && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('invoicing.void.title', { ref: popup.invoice.number })}
          description={t('invoicing.void.text')}
          confirmLabel={t('invoicing.void.action')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true, hint: t('invoicing.void.hint') }}
          errorText={t('invoicing.void.error')}
          onConfirm={async (reason) => {
            const invoice = await voidInvoice(popup.invoice.id, reason);
            done(t('invoicing.voidedMsg', { ref: invoice.number }));
          }}
        />
      )}
      {(popup?.kind === 'clear' || popup?.kind === 'bounce') && (
        <ConfirmDialog
          open
          onClose={close}
          title={t(`invoicing.cheque.${popup.kind}Title`, { ref: popup.payment.receiptNo })}
          description={t(`invoicing.cheque.${popup.kind}Text`, { amount: lkr(popup.payment.amount) })}
          confirmLabel={t(popup.kind === 'clear' ? 'invoicing.cheque.clear' : 'invoicing.cheque.bounce')}
          tone={popup.kind === 'clear' ? 'primary' : 'danger'}
          onConfirm={async () => {
            const p = await setChequeStatus(popup.payment.id, popup.kind === 'clear' ? 'CLEARED' : 'BOUNCED');
            done(
              t(p.status === 'CLEARED' ? 'invoicing.cheque.clearedMsg' : 'invoicing.cheque.bouncedMsg', {
                ref: p.receiptNo,
              }),
            );
          }}
        />
      )}
    </PageBody>
  );
}
