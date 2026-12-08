'use client';

/**
 * FR-42 · S-08.16 Customer portal – profile. The customer's account details as we hold them.
 * Customers can't change company details or credit terms here; they ask the sales team. Their own
 * password, language and 2-step sign-in are on the shared profile page (FR-01).
 */
import Link from 'next/link';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Icon } from '@/shared/components/ui/Icon';
import { formatLkr } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import styles from './Portal.module.css';
import { PortalFrame } from './PortalFrame';

export function PortalAccountPage() {
  const t = useT();
  const locale = useLocale();

  return (
    <PortalFrame narrow>
      {(account) => {
        const c = account.customer;
        return (
          <>
            <PageHeader
              title={t('portal.account.title')}
              description={t('portal.account.description')}
              actions={
                <Link href="/user-access/profile" className={buttonClassName({ variant: 'secondary' })}>
                  <Icon name="key" /> {t('portal.account.security')}
                </Link>
              }
            />
            <section className={styles.panel} aria-labelledby="account-company">
              <h2 id="account-company" className={styles.h3}>
                {t('portal.account.company')}
              </h2>
              <DetailList
                columns={2}
                items={[
                  { label: t('portal.account.name'), value: c.name },
                  { label: t('portal.account.code'), value: <span className={styles.mono}>{c.code}</span> },
                  { label: t('portal.account.type'), value: c.type },
                  { label: t('portal.account.contact'), value: c.contactName },
                  { label: t('portal.account.email'), value: c.contactEmail },
                  { label: t('portal.account.phone'), value: c.phone },
                ]}
              />
            </section>
            <section className={styles.panel} aria-labelledby="account-terms">
              <h2 id="account-terms" className={styles.h3}>
                {t('portal.account.terms')}
              </h2>
              <DetailList
                columns={2}
                items={[
                  {
                    label: t('portal.account.creditLimit'),
                    value: c.creditLimit > 0 ? formatLkr(c.creditLimit, locale) : t('portal.account.cashOnly'),
                  },
                  {
                    label: t('portal.account.paymentTerms'),
                    value: t('portal.account.days', { days: c.paymentTermsDays }),
                  },
                ]}
              />
              {c.onHold && <Callout tone="warn">{t('portal.home.onHold')}</Callout>}
            </section>
            <p className={styles.help}>{t('portal.account.changeHelp')}</p>
          </>
        );
      }}
    </PortalFrame>
  );
}
