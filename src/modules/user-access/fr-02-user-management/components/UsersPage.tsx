'use client';

import { useEffect, useState } from 'react';

import { AdminTabs, useRoleLabeller, useRoles } from '@/modules/user-access/fr-01-authentication';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { Pagination } from '@/shared/components/ui/Pagination';
import { RowMenu } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatLastSeen } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { listAllUsers } from '../api/users.api';
import { useUsers } from '../hooks/useUsers';
import type { User, UserFilters, UserStatus } from '../types/user.types';

import { ResetUserPasswordDialog } from './ResetUserPasswordDialog';
import { UserFormDialog } from './UserFormDialog';
import styles from './UsersPage.module.css';
import { UserStatusDialog } from './UserStatusDialog';

const PAGE_SIZE = 10;
/** Typing waits this long before the list reloads, so the backend is not asked on every key. */
const SEARCH_DELAY_MS = 250;
const STATUS_TONE: Record<UserStatus, BadgeTone> = { ACTIVE: 'ok', LOCKED: 'warn', DEACTIVATED: 'crit' };
const NO_FILTERS = { search: '', role: '', status: '', siteTeam: '' } as const;

type Dialog = { kind: 'form'; user: User | null } | { kind: 'reset'; user: User } | { kind: 'status'; user: User };

/** S-01.5 Users (FR-02). Users are never deleted, so the audit history stays complete (FR-03). */
export function UsersPage() {
  const t = useT();
  const locale = useLocale();
  const roleLabel = useRoleLabeller();
  const canCreate = usePermission('users-settings', 'C');
  const canEdit = usePermission('users-settings', 'U');
  const { roles } = useRoles();

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<UserFilters>({ ...NO_FILTERS, page: 1, pageSize: PAGE_SIZE });
  const { data, loading, error, reload } = useUsers(filters);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  // Everyone, unfiltered, for the summary tiles; reloaded after each change.
  const [everyone, setEveryone] = useState<User[]>([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    listAllUsers({ ...NO_FILTERS })
      .then((all) => active && setEveryone(all))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [version]);

  // Filters apply as they change (no Apply button); the search waits for a pause in typing.
  useEffect(() => {
    const timer = setTimeout(
      () => setFilters((f) => (f.search === search ? f : { ...f, search, page: 1 })),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [search]);

  function setFilter(patch: Partial<Omit<UserFilters, 'page' | 'pageSize'>>) {
    setFilters((f) => ({ ...f, ...patch, page: 1 }));
  }

  const setCount = [filters.role, filters.status, filters.siteTeam].filter(Boolean).length;
  function clear() {
    setSearch('');
    setFilters((f) => ({ ...f, ...NO_FILTERS, page: 1 }));
  }

  function finish(text: string) {
    setDialog(null);
    setMessage(text);
    reload();
    setVersion((v) => v + 1);
  }

  const count = (status: UserStatus) => everyone.filter((u) => u.status === status).length;
  const statusTile = (status: UserStatus, tone: 'ok' | 'warn' | 'neutral', icon: IconName) => ({
    id: status.toLowerCase(),
    icon,
    label: t(`users.status.${status}`),
    value: count(status),
    tone: count(status) > 0 ? tone : ('neutral' as const),
    active: filters.status === status,
    onClick: () => setFilter({ status: filters.status === status ? '' : status }),
  });

  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await listAllUsers(filters);
      const header = ['name', 'email', 'role', 'siteTeam', 'lastLogin', 'mfa', 'status'].map((k) =>
        t(`users.col.${k}`),
      );
      const lines = rows.map((u) => [
        u.fullName,
        u.email,
        roleLabel(u.role),
        u.siteTeam,
        u.lastLoginAt ?? '',
        u.mfaEnabled ? t('common.on') : t('common.off'),
        t(`users.status.${u.status}`),
      ]);
      const csv = [header, ...lines]
        .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');
      const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const roleOptions = roles.map((r) => ({ value: r.id, label: r.builtIn ? roleLabel(r.id) : r.label }));

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('admin.title') }, { label: t('users.title') }]}
        title={t('users.title')}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Icon name="download" />} loading={exporting} onClick={exportCsv}>
              {t('common.export')}
            </Button>
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => setDialog({ kind: 'form', user: null })}>
                {t('users.add')}
              </Button>
            )}
          </>
        }
      />
      <AdminTabs />

      {message && (
        <div className={styles.message}>
          <Callout tone="ok">{message}</Callout>
        </div>
      )}

      <StatTiles
        label={t('users.title')}
        tiles={[
          statusTile('ACTIVE', 'ok', 'check'),
          statusTile('LOCKED', 'warn', 'lock'),
          statusTile('DEACTIVATED', 'neutral', 'blocked'),
          {
            id: 'mfa',
            icon: 'shield',
            label: t('users.col.mfa'),
            value: everyone.filter((u) => u.mfaEnabled).length,
            hint: t('users.mfaOf', { total: everyone.length }),
          },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('users.searchPlaceholder'),
        }}
        activeCount={setCount}
        onClear={setCount || search ? clear : undefined}
        clearLabel={t('ui.clearFilters')}
      >
        <SelectField
          label={t('users.col.role')}
          value={filters.role}
          onChange={(e) => setFilter({ role: e.target.value as UserFilters['role'] })}
          placeholder={t('common.all')}
          options={roleOptions}
        />
        <SelectField
          label={t('users.col.status')}
          value={filters.status}
          onChange={(e) => setFilter({ status: e.target.value as UserFilters['status'] })}
          placeholder={t('common.all')}
          options={(['ACTIVE', 'LOCKED', 'DEACTIVATED'] as const).map((s) => ({
            value: s,
            label: t(`users.status.${s}`),
          }))}
        />
        <SelectField
          label={t('users.col.siteTeam')}
          value={filters.siteTeam}
          onChange={(e) => setFilter({ siteTeam: e.target.value })}
          placeholder={t('common.all')}
          options={data.siteTeams.map((s) => ({ value: s, label: s }))}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      <div className={styles.listBlock} aria-busy={loading}>
        <DataTable
          caption={t('users.title')}
          minWidth={980}
          pageSize={false}
          empty={<EmptyState icon="users" title={loading ? t('common.loading') : t('users.empty')} />}
        >
          <thead>
            <tr>
              <th scope="col">{t('users.col.name')}</th>
              <th scope="col">{t('users.col.email')}</th>
              <th scope="col">{t('users.col.role')}</th>
              <th scope="col">{t('users.col.siteTeam')}</th>
              <th scope="col">{t('users.col.lastLogin')}</th>
              <th scope="col">{t('users.col.mfa')}</th>
              <th scope="col">{t('users.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                {t('common.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <th scope="row" className={tableStyles.strong}>
                  {u.fullName}
                </th>
                <td className={tableStyles.full}>{u.email}</td>
                <td>{roleLabel(u.role)}</td>
                <td>{u.siteTeam}</td>
                <td>
                  {u.lastLoginAt
                    ? formatLastSeen(u.lastLoginAt, locale, {
                        today: t('time.today'),
                        yesterday: t('time.yesterday'),
                      })
                    : t('users.neverSignedIn')}
                </td>
                <td>{u.mfaEnabled ? t('common.on') : t('common.off')}</td>
                <td>
                  <Badge tone={STATUS_TONE[u.status]}>{t(`users.status.${u.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  {canEdit && (
                    <RowMenu
                      label={t('users.menuFor', { name: u.fullName })}
                      items={[
                        {
                          label: t('common.edit'),
                          icon: 'edit',
                          onSelect: () => setDialog({ kind: 'form', user: u }),
                        },
                        {
                          label: t('users.reset.action'),
                          icon: 'key',
                          onSelect: () => setDialog({ kind: 'reset', user: u }),
                        },
                        u.status === 'DEACTIVATED'
                          ? {
                              label: t('users.status.reactivate'),
                              icon: 'refresh',
                              onSelect: () => setDialog({ kind: 'status', user: u }),
                            }
                          : {
                              label: t('users.status.deactivate'),
                              icon: 'blocked',
                              danger: true,
                              onSelect: () => setDialog({ kind: 'status', user: u }),
                            },
                      ]}
                    />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>

        {data.total > 0 && (
          <Pagination
            page={filters.page}
            pageSize={filters.pageSize}
            total={data.total}
            label={t('users.title')}
            onPage={(page) => setFilters((f) => ({ ...f, page }))}
            onPageSize={(pageSize) => setFilters((f) => ({ ...f, pageSize, page: 1 }))}
          />
        )}
      </div>

      {dialog?.kind === 'form' && (
        <UserFormDialog
          key={dialog.user?.id ?? 'new'}
          open
          user={dialog.user}
          roles={roles}
          siteTeams={data.siteTeams}
          onClose={() => setDialog(null)}
          onSaved={() => finish(dialog.user ? t('users.form.updated') : t('users.form.created'))}
        />
      )}
      {dialog?.kind === 'reset' && (
        <ResetUserPasswordDialog
          key={dialog.user.id}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onDone={finish}
        />
      )}
      {dialog?.kind === 'status' && (
        <UserStatusDialog key={dialog.user.id} user={dialog.user} onClose={() => setDialog(null)} onDone={finish} />
      )}
    </div>
  );
}
