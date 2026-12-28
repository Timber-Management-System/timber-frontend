'use client';

/**
 * Species list (S-12.3 area). Search and filters, paging, a ••• menu per row.
 * Adding a species and deactivating are popups on this page; View / edit opens the detail page (S-22.2).
 * Species are never deleted (BR-09), so there is no Delete action.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { filterSpecies } from '../api/species.api';
import { useSpeciesList } from '../hooks/useSpecies';
import { tradeGroupKey } from '../schemas/species.schema';
import type { Species, SpeciesFilters } from '../types/species.types';

import { MasterDataTabs } from './MasterDataTabs';
import { SpeciesDeactivateDialog } from './SpeciesDeactivateDialog';
import { SpeciesFormDialog } from './SpeciesFormDialog';
import styles from './SpeciesListPage.module.css';

const PAGE_SIZE = 10;
const NO_FILTERS: SpeciesFilters = { search: '', status: 'all', protection: 'all' };

type Popup = { kind: 'add' } | { kind: 'status'; species: Species } | null;

export function SpeciesListPage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const canCreate = usePermission('users-settings', 'C');
  const canEdit = usePermission('users-settings', 'U');
  const { items, loading, error, replace } = useSpeciesList();
  const [filters, setFilters] = useState<SpeciesFilters>(NO_FILTERS);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const rows = filterSpecies(items, filters);

  const change = (next: Partial<SpeciesFilters>) => {
    setFilters((f) => ({ ...f, ...next }));
  };
  const close = () => setPopup(null);
  const done = (species: Species, text: string) => {
    replace(species);
    setMessage(text);
  };

  function actionsFor(s: Species): RowMenuItem[] {
    const open: RowMenuItem = {
      label: t('masterData.species.menu.open'),
      icon: canEdit ? 'edit' : 'eye',
      onSelect: () => router.push(`/audit-admin/master-data/species/${s.code}`),
    };
    if (!canEdit) return [open];
    return [
      open,
      s.active
        ? {
            label: t('masterData.species.menu.deactivate'),
            icon: 'blocked',
            danger: true,
            onSelect: () => setPopup({ kind: 'status', species: s }),
          }
        : {
            label: t('masterData.species.menu.reactivate'),
            icon: 'refresh',
            onSelect: () => setPopup({ kind: 'status', species: s }),
          },
    ];
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.species.title') },
        ]}
        title={t('masterData.species.title')}
        actions={
          <>
            <Link
              href="/audit-admin/master-data/protected-species"
              className={buttonClassName({ variant: 'secondary' })}
            >
              {t('masterData.register.title')}
            </Link>
            {canCreate && (
              <Button
                leftIcon={<Icon name="plus" />}
                onClick={() => {
                  setMessage('');
                  setPopup({ kind: 'add' });
                }}
              >
                {t('masterData.species.add')}
              </Button>
            )}
          </>
        }
      />

      <div className={styles.tabs}>
        <MasterDataTabs />
      </div>

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <div className={styles.filters}>
        <TextField
          label={t('masterData.species.searchLabel')}
          icon="search"
          type="search"
          placeholder={t('masterData.species.searchPlaceholder')}
          value={filters.search}
          onChange={(e) => change({ search: e.target.value })}
        />
        <SelectField
          label={t('masterData.species.filter.status')}
          value={filters.status}
          onChange={(e) => change({ status: e.target.value as SpeciesFilters['status'] })}
          options={(['all', 'active', 'inactive'] as const).map((v) => ({
            value: v,
            label: t(`masterData.species.statusOption.${v}`),
          }))}
        />
        <SelectField
          label={t('masterData.species.filter.protection')}
          value={filters.protection}
          onChange={(e) => change({ protection: e.target.value as SpeciesFilters['protection'] })}
          options={(['all', 'protected', 'other'] as const).map((v) => ({
            value: v,
            label: t(`masterData.species.protectionOption.${v}`),
          }))}
        />
      </div>

      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!error && (
        <DataTable
          caption={t('masterData.species.title')}
          minWidth={860}
          pageSize={PAGE_SIZE}
          empty={
            <EmptyState
              icon="leaf"
              title={
                loading
                  ? t('common.loading')
                  : t(items.length === 0 ? 'masterData.species.none' : 'masterData.species.empty')
              }
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('masterData.species.col.code')}</th>
              <th scope="col">{t('masterData.species.col.name')}</th>
              <th scope="col">{t('masterData.species.col.group')}</th>
              <th scope="col">{t('masterData.species.col.protection')}</th>
              <th scope="col">{t('masterData.species.col.status')}</th>
              <th scope="col">{t('masterData.species.col.updated')}</th>
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.code} className={s.active ? undefined : styles.inactive}>
                <td>
                  <Link href={`/audit-admin/master-data/species/${s.code}`} className={tableStyles.ref}>
                    {s.code}
                  </Link>
                </td>
                <td>
                  <span className={styles.name}>{s.nameEn}</span>
                  {s.scientificName && <span className={styles.sci}>{s.scientificName}</span>}
                </td>
                <td>{t(tradeGroupKey(s.tradeGroup))}</td>
                <td>{s.protectedSpecies ? <Badge tone="warn">{t('masterData.species.protected')}</Badge> : '-'}</td>
                <td>
                  <Badge tone={s.active ? 'ok' : 'neutral'}>
                    {t(s.active ? 'masterData.species.active' : 'masterData.species.inactive')}
                  </Badge>
                </td>
                <td>{formatDate(s.updatedAt, locale)}</td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: s.code })} items={actionsFor(s)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {popup?.kind === 'add' && (
        <SpeciesFormDialog
          onClose={close}
          onSaved={(s) => done(s, t('masterData.species.createdMsg', { name: s.nameEn }))}
        />
      )}
      {popup?.kind === 'status' && (
        <SpeciesDeactivateDialog
          species={popup.species}
          onClose={close}
          onDone={(s) =>
            done(
              s,
              t(s.active ? 'masterData.species.reactivatedMsg' : 'masterData.species.deactivatedMsg', {
                name: s.nameEn,
              }),
            )
          }
        />
      )}
    </div>
  );
}
