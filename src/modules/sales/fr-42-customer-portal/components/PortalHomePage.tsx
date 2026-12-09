'use client';

/**
 * FR-42 · S-24.2 Portal home. What a customer usually wants to know, in plain words: what do I
 * owe, when is my timber coming, and is anything still open with you.
 */
import Link from 'next/link';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { invoiceRows, portalSummary } from '../utils/portal';

import styles from './Portal.module.css';
import { PortalFrame } from './PortalFrame';
import { INVOICE_TONE, ORDER_TONE, orderHref, portalInvoiceHref } from './status';

export function PortalHomePage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();

  return (
    <PortalFrame>
      {(account) => {
        const summary = portalSummary(account, today);
        const openInvoices = invoiceRows(account, today)
          .filter((r) => r.balance > 0)
          .sort((a, b) => a.invoice.dueDate.localeCompare(b.invoice.dueDate))
          .slice(0, 4);
        const recentOrders = [...account.orders].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
        return (
          <>
            <PageHeader
              title={t('portal.home.title', { name: account.customer.contactName })}
              description={t('portal.home.description', { company: account.customer.name })}
            />
            {account.customer.onHold && <Callout tone="warn">{t('portal.home.onHold')}</Callout>}
            <StatTiles
              label={t('ui.summary')}
              tiles={[
                {
                  id: 'balance',
                  label: t('portal.home.balance'),
                  value: formatLkr(summary.balance, locale),
                  hint: t('portal.home.termsHint', { days: account.customer.paymentTermsDays }),
                },
                {
                  id: 'overdue',
                  label: t('portal.home.overdue'),
                  value: formatLkr(summary.overdue, locale),
                  hint: t('portal.home.overdueHint', { count: summary.overdueCount }),
                  tone: summary.overdue > 0 ? 'crit' : 'ok',
                },
                {
                  id: 'orders',
                  label: t('portal.home.openOrders'),
                  value: summary.openOrders,
                  hint: summary.nextDelivery
                    ? t('portal.home.nextDelivery', { date: formatDate(summary.nextDelivery.date, locale) })
                    : t('portal.home.noDelivery'),
                },
                {
                  id: 'cases',
                  label: t('portal.home.openCases'),
                  value: summary.openCases,
                  tone: summary.openCases ? 'warn' : 'neutral',
                },
              ]}
            />

            <div className={styles.twoCols}>
              <section className={styles.panel} aria-labelledby="home-orders">
                <div className={styles.panelHead}>
                  <h2 id="home-orders" className={styles.h3}>
                    {t('portal.home.recentOrders')}
                  </h2>
                  <Link className={styles.more} href="/portal/orders">
                    {t('common.viewAll')} <Icon name="chevronRight" />
                  </Link>
                </div>
                {recentOrders.length === 0 ? (
                  <p className={styles.muted}>{t('portal.orders.empty')}</p>
                ) : (
                  <ul className={styles.cards}>
                    {recentOrders.map((o) => (
                      <li key={o.ref}>
                        <Link href={orderHref(o.ref)} className={styles.card}>
                          <span className={styles.cardTop}>
                            <span className={styles.mono}>{o.ref}</span>
                            <Badge tone={ORDER_TONE[o.status]}>{t(`portal.orderStatus.${o.status}`)}</Badge>
                          </span>
                          <span className={styles.cardText}>{o.summary}</span>
                          <span className={styles.muted}>
                            {formatM3(o.quantityM3, locale)} · {formatLkr(o.amount, locale)}
                            {o.expectedDate &&
                              ` · ${t('portal.orders.expected', { date: formatDate(o.expectedDate, locale) })}`}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={styles.panel} aria-labelledby="home-invoices">
                <div className={styles.panelHead}>
                  <h2 id="home-invoices" className={styles.h3}>
                    {t('portal.home.toPay')}
                  </h2>
                  <Link className={styles.more} href="/portal/invoices">
                    {t('common.viewAll')} <Icon name="chevronRight" />
                  </Link>
                </div>
                {openInvoices.length === 0 ? (
                  <p className={styles.muted}>{t('portal.home.allPaid')}</p>
                ) : (
                  <ul className={styles.cards}>
                    {openInvoices.map((r) => (
                      <li key={r.invoice.id}>
                        <Link href={portalInvoiceHref(r.invoice.id)} className={styles.card}>
                          <span className={styles.cardTop}>
                            <span className={styles.mono}>{r.invoice.number}</span>
                            <Badge tone={INVOICE_TONE[r.status]}>{t(`portal.invoiceStatus.${r.status}`)}</Badge>
                          </span>
                          <span className={styles.cardText}>{formatLkr(r.balance, locale)}</span>
                          <span className={styles.muted}>
                            {t('portal.invoices.dueOn', { date: formatDate(r.invoice.dueDate, locale) })}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <p className={styles.help}>
              {t('portal.home.help')} <Link href="/portal/support">{t('portal.home.helpLink')}</Link>
            </p>
          </>
        );
      }}
    </PortalFrame>
  );
}
