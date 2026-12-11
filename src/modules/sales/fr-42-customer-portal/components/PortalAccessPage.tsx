'use client';

/**
 * FR-42 staff page: who can use the customer portal. S-24.9 Invite customer to portal (dialog),
 * resend an invite, suspend or reactivate access. The invite goes to the contact email on the
 * customer record (FR-35); to send it somewhere else, change the contact there first.
 */
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { toCompanyDate } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import type { PortalAccess } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { invitePortalUser, loadPortalAccess, setPortalSuspended, type PortalAccessRow } from '../api/portal.api';

import styles from './Portal.module.css';
import { ACCESS_TONE } from './status';

type Popup = { kind: 'invite' | 'suspend' | 'reactivate'; row: PortalAccessRow } | null;
const ACCESS: PortalAccess[] = ['ACTIVE', 'INVITED', 'NONE', 'SUSPENDED'];

export function PortalAccessPage() {
  const t = useT();
  const locale = useLocale();
  const canManage = usePermission('customers-sales', 'U');
  const [rows, setRows] = useState<PortalAccessRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState('');
  const [access, setAccess] = useState<'' | PortalAccess>('');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadPortalAccess()
      .then((d) => !cancelled && setRows(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const all = rows ?? [];
  const q = query.trim().toLowerCase();
  const shown = all.filter(
    (r) =>
      (!access || r.portalAccess === access) &&
      (!q || [r.name, r.code, r.contactEmail, r.contactName].some((v) => v.toLowerCase().includes(q))),
  );
  const count = (a: PortalAccess) => all.filter((r) => r.portalAccess === a).length;

  const done = (text: string) => {
    setMessage(text);
    reload();
  };

  function actions(r: PortalAccessRow): RowMenuItem[] {
    if (!canManage) return [];
    if (r.portalAccess === 'SUSPENDED') {
      return [
        {
          label: t('portal.admin.reactivate'),
          icon: 'check',
          onSelect: () => setPopup({ kind: 'reactivate', row: r }),
        },
      ];
    }
    return [
      {
        label: t(r.portalAccess === 'NONE' ? 'portal.admin.invite' : 'portal.admin.resend'),
        icon: 'mail',
        onSelect: () => setPopup({ kind: 'invite', row: r }),
      },
      ...(r.portalAccess !== 'NONE'
        ? [
            {
              label: t('portal.admin.suspend'),
              icon: 'blocked' as const,
              danger: true,
              onSelect: () => setPopup({ kind: 'suspend', row: r }),
            },
          ]
        : []),
    ];
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          { label: t('portal.admin.breadcrumb'), href: '/sales/customers' },
          { label: t('portal.admin.title') },
        ]}
        title={t('portal.admin.title')}
        description={t('portal.admin.description')}
      />
      <StatTiles
        label={t('ui.summary')}
        tiles={ACCESS.map((a) => ({
          id: a,
          label: t(`portal.access.${a}`),
          value: count(a),
          tone: ACCESS_TONE[a] === 'neutral' ? 'neutral' : ACCESS_TONE[a],
          onClick: () => setAccess((cur) => (cur === a ? '' : a)),
          active: access === a,
        }))}
      />
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>
      <FilterBar
        search={{ label: t('common.search'), value: query, onChange: setQuery, placeholder: t('portal.admin.search') }}
        onClear={
          query || access
            ? () => {
                setQuery('');
                setAccess('');
              }
            : undefined
        }
        clearLabel={t('ui.clearFilters')}
        summary={rows && t('ui.showing', { count: shown.length, total: all.length })}
      >
        <SelectField
          label={t('portal.admin.access')}
          value={access}
          placeholder={t('common.all')}
          onChange={(e) => setAccess(e.target.value as '' | PortalAccess)}
          options={ACCESS.map((a) => ({ value: a, label: t(`portal.access.${a}`) }))}
        />
      </FilterBar>

      {!rows && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {rows &&
        (shown.length === 0 ? (
          <EmptyState icon="users" title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
        ) : (
          <DataTable caption={t('portal.admin.title')} minWidth={820}>
            <thead>
              <tr>
                <th scope="col">{t('portal.admin.customer')}</th>
                <th scope="col">{t('portal.admin.signIn')}</th>
                <th scope="col">{t('portal.admin.access')}</th>
                <th scope="col">{t('portal.admin.invited')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.code} className={r.portalAccess === 'SUSPENDED' ? tableStyles.rowCrit : undefined}>
                  <td>
                    <span className={tableStyles.strong}>{r.name}</span>
                    <span className={tableStyles.sub}>
                      {r.code} · {r.type}
                    </span>
                  </td>
                  <td>
                    {r.contactEmail || '-'}
                    <span className={tableStyles.sub}>{r.contactName}</span>
                  </td>
                  <td>
                    <Badge tone={ACCESS_TONE[r.portalAccess]}>{t(`portal.access.${r.portalAccess}`)}</Badge>
                  </td>
                  <td>{r.portalInvitedAt ? formatDate(toCompanyDate(r.portalInvitedAt), locale) : '-'}</td>
                  <td className={tableStyles.actions}>
                    {canManage && <RowMenu label={t('common.moreActions', { name: r.name })} items={actions(r)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      <p className={styles.help}>
        {t('portal.admin.help')} <Link href="/sales/customers">{t('portal.admin.customersLink')}</Link>
      </p>

      {popup?.kind === 'invite' && (
        <ConfirmDialog
          open
          onClose={() => setPopup(null)}
          title={t('portal.admin.inviteTitle', { name: popup.row.name })}
          description={t('portal.admin.inviteText', { email: popup.row.contactEmail, contact: popup.row.contactName })}
          confirmLabel={t(popup.row.portalAccess === 'NONE' ? 'portal.admin.invite' : 'portal.admin.resend')}
          errorText={t('portal.errors.NO_EMAIL')}
          onConfirm={async () => {
            await invitePortalUser(popup.row.code);
            done(t('portal.admin.invitedMsg', { email: popup.row.contactEmail }));
          }}
        >
          {popup.row.onHold && <Callout tone="warn">{t('portal.admin.onHoldNote')}</Callout>}
        </ConfirmDialog>
      )}
      {(popup?.kind === 'suspend' || popup?.kind === 'reactivate') && (
        <ConfirmDialog
          open
          onClose={() => setPopup(null)}
          title={t(`portal.admin.${popup.kind}Title`, { name: popup.row.name })}
          description={t(`portal.admin.${popup.kind}Text`)}
          confirmLabel={t(`portal.admin.${popup.kind}`)}
          tone={popup.kind === 'suspend' ? 'danger' : 'primary'}
          reason={{ label: t('common.reason'), required: true, hint: t('portal.admin.reasonHint') }}
          errorText={t('portal.errors.REASON_REQUIRED')}
          onConfirm={async (reason) => {
            await setPortalSuspended(popup.row.code, popup.kind === 'suspend', reason);
            done(t(`portal.admin.${popup.kind}Msg`, { name: popup.row.name }));
          }}
        />
      )}
    </PageBody>
  );
}
