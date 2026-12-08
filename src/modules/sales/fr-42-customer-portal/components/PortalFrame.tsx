'use client';

/**
 * Wraps every portal page: loads the customer's own account and shows a clear message instead of
 * the page when the user is staff, the email isn't linked to a customer, or access is suspended.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { portalErrorKey } from '../api/portal.api';
import { usePortalAccount } from '../hooks/usePortalAccount';
import type { PortalAccount } from '../utils/portal';

export function PortalFrame({
  narrow,
  children,
}: {
  narrow?: boolean;
  children: (account: PortalAccount, reload: () => void, email: string) => ReactNode;
}) {
  const t = useT();
  const { data, error, staff, loading, reload, email } = usePortalAccount();

  if (staff) {
    return (
      <PageBody narrow>
        <EmptyState
          icon="users"
          title={t('portal.staff.title')}
          text={t('portal.staff.text')}
          action={
            <Link href="/sales/customer-portal" className={buttonClassName({ variant: 'primary' })}>
              {t('portal.staff.manage')}
            </Link>
          }
        />
      </PageBody>
    );
  }
  if (error) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t(portalErrorKey(error))}</Callout>
      </PageBody>
    );
  }
  if (loading || !data) return <PageBody>{t('common.loading')}</PageBody>;
  return <PageBody narrow={narrow}>{children(data, reload, email)}</PageBody>;
}
