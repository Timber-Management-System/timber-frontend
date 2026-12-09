'use client';

/**
 * FR-40 Customer credit page: one customer's position against their limit, the printable customer
 * statement (S-08.25, WR-07) for a chosen period, their override requests and the credit history.
 */
import Link from 'next/link';
import { useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { TextField } from '@/shared/components/ui/TextField';
import { addDays, companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatTime } from '@/shared/lib/format';
import { AGEING_BUCKETS, customerPosition } from '@/shared/types/sales-ledger';
import { noPrint, PrintButton, PrintSheet } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useCreditControl } from '../hooks/useCreditControl';
import { creditRow, customerStatement, NEAR_LIMIT_PERCENT } from '../utils/credit';

import styles from './CreditControl.module.css';
import { CreditPopups, useCreditAccess, type CreditPopup } from './CreditPopups';
import { APPROVAL_TONE, CREDIT_LIST, STANDING_TONE } from './status';

/** Statements start on the 1st of the month, three months back, by default. */
function defaultFrom(today: string) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 3, 1);
  return d.toISOString().slice(0, 10);
}

export function CustomerCreditPage({ customerCode }: { customerCode: string }) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const { data, error, reload } = useCreditControl();
  const access = useCreditAccess();
  const [from, setFrom] = useState(defaultFrom(today));
  const [to, setTo] = useState(today);
  const [popup, setPopup] = useState<CreditPopup>(null);
  const [message, setMessage] = useState('');
  const lkr = (n: number) => formatLkr(n, locale);

  const ledger = data?.ledger;
  const customer = ledger?.customers.find((c) => c.code === customerCode);

  if (error || (ledger && !customer)) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t('creditControl.notFound')}</Callout>
      </PageBody>
    );
  }
  if (!ledger || !customer || !data) return <PageBody>{t('common.loading')}</PageBody>;

  const row = creditRow(customerPosition(customer, ledger, today));
  const validPeriod = Boolean(from && to && from <= to);
  const statement = customerStatement(ledger, customer.code, validPeriod ? from : to, to);
  const overrides = ledger.overrides.filter((o) => o.customerCode === customer.code);
  const events = data.events.filter((e) => e.customerCode === customer.code);
  const pendingCheques = ledger.payments.filter(
    (p) => p.customerCode === customer.code && p.status === 'PENDING_CLEARANCE',
  );

  const open = (next: CreditPopup) => {
    setMessage('');
    setPopup(next);
  };
  const done = (text: string) => {
    setMessage(text);
    reload();
  };

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('creditControl.title'), href: CREDIT_LIST }, { label: customer.name }]}
        title={customer.name}
        description={t('creditControl.customer.description', { code: customer.code, type: customer.type })}
        actions={
          <>
            <Link href={CREDIT_LIST} className={buttonClassName({ variant: 'ghost' })}>
              <Icon name="arrowLeft" /> {t('common.back')}
            </Link>
            <PrintButton label={t('creditControl.statement.print')} variant="secondary" />
            {access.canRemind && row.outstanding > 0 && (
              <Button
                variant="secondary"
                leftIcon={<Icon name="mail" />}
                onClick={() => open({ kind: 'remind', customer })}
              >
                {t('creditControl.remind.action')}
              </Button>
            )}
            {access.canHold &&
              (customer.onHold ? (
                <Button leftIcon={<Icon name="check" />} onClick={() => open({ kind: 'release', customer })}>
                  {t('creditControl.release.action')}
                </Button>
              ) : (
                <Button
                  variant="danger"
                  leftIcon={<Icon name="blocked" />}
                  onClick={() => open({ kind: 'hold', customer })}
                >
                  {t('creditControl.hold.action')}
                </Button>
              ))}
          </>
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>
      {customer.onHold && (
        <Callout tone="crit">
          {t('creditControl.customer.onHold', { reason: customer.holdReason ?? t('common.notSpecified') })}
        </Callout>
      )}

      <div className={noPrint}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('creditControl.field.standing'),
              value: <Badge tone={STANDING_TONE[row.standing]}>{t(`creditControl.standing.${row.standing}`)}</Badge>,
            },
            {
              label: t('creditControl.field.limit'),
              value: (
                <>
                  {customer.creditLimit > 0 ? lkr(customer.creditLimit) : t('creditControl.cashOnly')}{' '}
                  {access.canLimit && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => open({ kind: 'limit', customer, exposure: row.exposure })}
                    >
                      {t('common.edit')}
                    </Button>
                  )}
                </>
              ),
            },
            {
              label: t('creditControl.field.used'),
              value: (
                <Meter
                  value={row.exposure}
                  max={customer.creditLimit}
                  label={t('creditControl.usedLabel', { name: customer.name })}
                  valueText={`${lkr(row.exposure)} · ${Math.round(row.usedPercent)}%`}
                  warnAt={NEAR_LIMIT_PERCENT}
                />
              ),
            },
            { label: t('creditControl.field.available'), value: lkr(row.available) },
            { label: t('creditControl.field.outstanding'), value: lkr(row.outstanding) },
            { label: t('creditControl.field.uninvoiced'), value: lkr(row.uninvoiced) },
            {
              label: t('creditControl.field.overdue'),
              value: row.oldestOverdueDays
                ? `${lkr(row.overdue)} · ${t('creditControl.daysOverdue', { days: row.oldestOverdueDays })}`
                : lkr(row.overdue),
            },
            {
              label: t('creditControl.field.terms'),
              value: t('creditControl.termsDays', { days: customer.paymentTermsDays }),
            },
            { label: t('creditControl.field.contact'), value: `${customer.contactName} · ${customer.phone}` },
            { label: t('creditControl.field.email'), value: customer.contactEmail },
          ]}
        />
        {pendingCheques.length > 0 && (
          <Callout tone="info">
            {t('creditControl.customer.pendingCheques', {
              count: pendingCheques.length,
              amount: lkr(pendingCheques.reduce((s, p) => s + p.amount, 0)),
            })}
          </Callout>
        )}
      </div>

      <section className={styles.section} aria-labelledby="statement-heading">
        <h2 id="statement-heading" className={`${styles.h3} ${noPrint}`}>
          {t('creditControl.statement.title')}
        </h2>
        <div className={`${styles.period} ${noPrint}`}>
          <TextField
            label={t('creditControl.statement.from')}
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
          <TextField
            label={t('creditControl.statement.to')}
            type="date"
            value={to}
            max={today}
            onChange={(e) => setTo(e.target.value)}
          />
          <Button variant="ghost" onClick={() => setFrom(addDays(today, -365))}>
            {t('creditControl.statement.lastYear')}
          </Button>
        </div>
        {!validPeriod && <Callout tone="warn">{t('creditControl.statement.badPeriod')}</Callout>}

        <PrintSheet title={t('creditControl.statement.docTitle', { name: customer.name })}>
          <header className={styles.docHeader}>
            <div>
              <p className={styles.docCompany}>{t('creditControl.doc.company')}</p>
              <p className={styles.muted}>{t('creditControl.doc.companyLine')}</p>
            </div>
            <div className={styles.docTitle}>
              <h2>{t('creditControl.statement.heading')}</h2>
              <p>
                {formatDate(statement.from, locale)} – {formatDate(statement.to, locale)}
              </p>
            </div>
          </header>
          <div className={styles.docMeta}>
            <div>
              <p className={styles.docLabel}>{t('creditControl.statement.to_customer')}</p>
              <p className={styles.docStrong}>{customer.name}</p>
              <p className={styles.muted}>{customer.contactName}</p>
              <p className={styles.muted}>{customer.contactEmail}</p>
            </div>
            <div>
              <p className={styles.docLabel}>{t('creditControl.statement.closing')}</p>
              <p className={styles.docStrong}>{lkr(statement.closing)}</p>
              <p className={styles.muted}>
                {t('creditControl.field.limit')}:{' '}
                {customer.creditLimit > 0 ? lkr(customer.creditLimit) : t('creditControl.cashOnly')} ·{' '}
                {t('creditControl.termsDays', { days: customer.paymentTermsDays })}
              </p>
            </div>
          </div>

          <div className={styles.lines}>
            <table className={styles.linesTable}>
              <caption className="sr-only">{t('creditControl.statement.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('creditControl.field.date')}</th>
                  <th scope="col">{t('creditControl.statement.ref')}</th>
                  <th scope="col">{t('creditControl.statement.detail')}</th>
                  <th scope="col" className={styles.num}>
                    {t('creditControl.statement.debit')}
                  </th>
                  <th scope="col" className={styles.num}>
                    {t('creditControl.statement.credit')}
                  </th>
                  <th scope="col" className={styles.num}>
                    {t('creditControl.statement.balance')}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>{formatDate(statement.from, locale)}</td>
                  <td colSpan={4}>{t('creditControl.statement.opening')}</td>
                  <td className={styles.num}>{lkr(statement.opening)}</td>
                </tr>
                {statement.lines.map((l) => (
                  <tr key={`${l.kind}-${l.ref}`}>
                    <td>{formatDate(l.date, locale)}</td>
                    <td className={styles.mono}>{l.ref}</td>
                    <td>
                      {t(`creditControl.statement.kind.${l.kind}`)}
                      {l.detail && ` · ${l.detail}`}
                    </td>
                    <td className={styles.num}>{l.debit ? lkr(l.debit) : ''}</td>
                    <td className={styles.num}>{l.credit ? lkr(l.credit) : ''}</td>
                    <td className={styles.num}>{lkr(l.balance)}</td>
                  </tr>
                ))}
                {statement.lines.length === 0 && (
                  <tr>
                    <td colSpan={6} className={styles.muted}>
                      {t('creditControl.statement.noLines')}
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className={styles.totalRow}>
                  <th scope="row" colSpan={3}>
                    {t('creditControl.statement.totals')}
                  </th>
                  <td className={styles.num}>{lkr(statement.totalDebit)}</td>
                  <td className={styles.num}>{lkr(statement.totalCredit)}</td>
                  <td className={styles.num}>{lkr(statement.closing)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className={styles.ageingGrid} role="group" aria-label={t('creditControl.tabs.ageing')}>
            {AGEING_BUCKETS.map((b) => (
              <div key={b}>
                <span className={styles.docLabel}>{t(`creditControl.ageing.${b}`)}</span>
                <strong>{lkr(row.ageing[b])}</strong>
              </div>
            ))}
            <div>
              <span className={styles.docLabel}>{t('creditControl.field.total')}</span>
              <strong>{lkr(row.outstanding)}</strong>
            </div>
          </div>
          <p className={styles.docFoot}>{t('creditControl.statement.foot')}</p>
        </PrintSheet>
      </section>

      <section className={`${styles.section} ${noPrint}`} aria-labelledby="overrides-heading">
        <h2 id="overrides-heading" className={styles.h3}>
          {t('creditControl.tabs.overrides')}
        </h2>
        {overrides.length === 0 ? (
          <p className={styles.muted}>{t('creditControl.override.none')}</p>
        ) : (
          <ul className={styles.timeline}>
            {overrides.map((o) => (
              <li key={o.id}>
                <div className={styles.timelineHead}>
                  <span>
                    <span className={styles.mono}>{o.orderRef}</span> · {lkr(o.amount)}
                  </span>
                  <Badge tone={APPROVAL_TONE[o.status]}>{t(`creditControl.approval.${o.status}`)}</Badge>
                </div>
                <p className={styles.muted}>
                  {o.reason} – {o.requestedBy}, {formatDate(toCompanyDate(o.requestedAt), locale)}
                </p>
                {o.decidedBy && (
                  <p className={styles.muted}>
                    {o.decidedBy}
                    {o.decisionNote && `: ${o.decisionNote}`}
                  </p>
                )}
                {o.status === 'PENDING' && access.canDecide && !access.isOwnRequest(o) && (
                  <p>
                    <Button size="sm" onClick={() => open({ kind: 'approve', request: o })}>
                      {t('common.approve')}
                    </Button>{' '}
                    <Button size="sm" variant="ghost" onClick={() => open({ kind: 'reject', request: o })}>
                      {t('common.reject')}
                    </Button>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {access.canRequest && !customer.onHold && (
          <p>
            <Button
              variant="secondary"
              leftIcon={<Icon name="shield" />}
              onClick={() => open({ kind: 'override', customerCode: customer.code })}
            >
              {t('creditControl.override.action')}
            </Button>
          </p>
        )}
      </section>

      <section className={`${styles.section} ${noPrint}`} aria-labelledby="history-heading">
        <h2 id="history-heading" className={styles.h3}>
          {t('creditControl.history.title')}
        </h2>
        {events.length === 0 ? (
          <p className={styles.muted}>{t('creditControl.history.none')}</p>
        ) : (
          <ul className={styles.timeline}>
            {events.map((e) => (
              <li key={e.id}>
                <div className={styles.timelineHead}>
                  <span>
                    {t(`creditControl.history.${e.type}`, {
                      from: lkr(e.from ?? 0),
                      to: lkr(e.to ?? 0),
                    })}
                  </span>
                  <span className={styles.muted}>
                    {formatDate(toCompanyDate(e.at), locale)} {formatTime(e.at, locale)} · {e.by}
                  </span>
                </div>
                <p className={styles.muted}>{e.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CreditPopups popup={popup} ledger={ledger} onClose={() => setPopup(null)} onDone={done} />
    </PageBody>
  );
}
