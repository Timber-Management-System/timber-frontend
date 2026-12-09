'use client';

/**
 * FR-42 · S-24.3 My orders and S-24.4 / S-24.8 Order detail & tracking (also used on a phone).
 */
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { DetailList } from '@/shared/components/ui/DetailList';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Stepper } from '@/shared/components/ui/Stepper';
import { formatDate, formatLkr, formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { ORDER_STEPS, orderStepIndex } from '../utils/portal';

import styles from './Portal.module.css';
import { PortalFrame } from './PortalFrame';
import { DELIVERY_TONE, ORDER_TONE, orderHref, portalInvoiceHref } from './status';

export function PortalOrdersPage() {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState('');

  return (
    <PortalFrame>
      {(account) => {
        const q = query.trim().toLowerCase();
        const orders = [...account.orders]
          .sort((a, b) => b.date.localeCompare(a.date))
          .filter((o) => !q || [o.ref, o.summary].some((v) => v.toLowerCase().includes(q)));
        return (
          <>
            <PageHeader title={t('portal.orders.title')} description={t('portal.orders.description')} />
            <FilterBar
              search={{
                label: t('common.search'),
                value: query,
                onChange: setQuery,
                placeholder: t('portal.orders.search'),
              }}
              onClear={query ? () => setQuery('') : undefined}
              clearLabel={t('ui.clearFilters')}
              summary={t('ui.showing', { count: orders.length, total: account.orders.length })}
            />
            {orders.length === 0 ? (
              <EmptyState icon="clipboard" title={t('portal.orders.empty')} text={t('portal.orders.emptyHint')} />
            ) : (
              <DataTable caption={t('portal.orders.title')} minWidth={720}>
                <thead>
                  <tr>
                    <th scope="col">{t('portal.field.order')}</th>
                    <th scope="col">{t('portal.field.items')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('portal.field.value')}
                    </th>
                    <th scope="col">{t('portal.field.expected')}</th>
                    <th scope="col">{t('portal.field.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.ref}>
                      <td>
                        <Link className={tableStyles.ref} href={orderHref(o.ref)}>
                          {o.ref}
                        </Link>
                        <span className={tableStyles.sub}>{formatDate(o.date, locale)}</span>
                      </td>
                      <td>
                        {o.summary}
                        <span className={tableStyles.sub}>{formatM3(o.quantityM3, locale)}</span>
                      </td>
                      <td className={tableStyles.num}>{formatLkr(o.amount, locale)}</td>
                      <td>{o.expectedDate ? formatDate(o.expectedDate, locale) : '—'}</td>
                      <td>
                        <Badge tone={ORDER_TONE[o.status]}>{t(`portal.orderStatus.${o.status}`)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </>
        );
      }}
    </PortalFrame>
  );
}

export function PortalOrderPage({ orderRef }: { orderRef: string }) {
  const t = useT();
  const locale = useLocale();

  return (
    <PortalFrame narrow>
      {(account) => {
        const order = account.orders.find((o) => o.ref === orderRef);
        if (!order) return <Callout tone="crit">{t('portal.notFound')}</Callout>;
        const invoice = account.invoices.find((i) => i.id === order.invoiceId);
        const step = orderStepIndex(order.status);
        return (
          <>
            <PageHeader
              breadcrumb={[{ label: t('portal.orders.title'), href: '/portal/orders' }, { label: order.ref }]}
              title={t('portal.order.title', { ref: order.ref })}
              description={order.summary}
              actions={
                <Link href="/portal/orders" className={buttonClassName({ variant: 'ghost' })}>
                  <Icon name="arrowLeft" /> {t('common.back')}
                </Link>
              }
            />
            {order.status === 'CANCELLED' ? (
              <Callout tone="warn">{t('portal.order.cancelled')}</Callout>
            ) : (
              <section className={styles.tracking} aria-label={t('portal.order.tracking')}>
                <p className={styles.trackingNow}>{t(`portal.orderNow.${order.status}`)}</p>
                <Stepper
                  steps={ORDER_STEPS.map((s) => t(`portal.orderStatus.${s}`))}
                  current={order.status === 'DELIVERED' ? ORDER_STEPS.length : step}
                  label={t('portal.order.tracking')}
                  completedLabel={t('common.completed')}
                />
              </section>
            )}

            <section className={styles.panel} aria-labelledby="order-details">
              <h2 id="order-details" className={styles.h3}>
                {t('portal.order.details')}
              </h2>
              <DetailList
                columns={2}
                items={[
                  { label: t('portal.field.ordered'), value: formatDate(order.date, locale) },
                  {
                    label: t('portal.field.expected'),
                    value: order.expectedDate ? formatDate(order.expectedDate, locale) : '—',
                  },
                  { label: t('portal.field.quantity'), value: formatM3(order.quantityM3, locale) },
                  { label: t('portal.field.value'), value: formatLkr(order.amount, locale) },
                  {
                    label: t('portal.field.invoice'),
                    value: invoice ? (
                      <Link className={styles.link} href={portalInvoiceHref(invoice.id)}>
                        {invoice.number}
                      </Link>
                    ) : (
                      t('portal.order.notInvoiced')
                    ),
                  },
                ]}
              />
            </section>

            <section className={styles.panel} aria-labelledby="order-deliveries">
              <h2 id="order-deliveries" className={styles.h3}>
                {t('portal.deliveries.title')}
              </h2>
              {order.deliveries.length === 0 ? (
                <p className={styles.muted}>{t('portal.order.noDeliveries')}</p>
              ) : (
                <ul className={styles.cards}>
                  {order.deliveries.map((d) => (
                    <li key={d.noteNo} className={styles.card}>
                      <span className={styles.cardTop}>
                        <span className={styles.mono}>{d.noteNo}</span>
                        <Badge tone={DELIVERY_TONE[d.status]}>{t(`portal.deliveryStatus.${d.status}`)}</Badge>
                      </span>
                      <span className={styles.cardText}>
                        {formatDate(d.date, locale)} · {formatM3(d.quantityM3, locale)}
                      </span>
                      <span className={styles.muted}>
                        {t('portal.deliveries.vehicle', { vehicle: d.vehicle, driver: d.driver })}
                        {d.receivedBy && ` · ${t('portal.deliveries.receivedBy', { name: d.receivedBy })}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <p className={styles.help}>
              {t('portal.order.problem')} <Link href="/portal/support">{t('portal.home.helpLink')}</Link>
            </p>
          </>
        );
      }}
    </PortalFrame>
  );
}
