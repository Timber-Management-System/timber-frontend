'use client';

/** S-22.5 Products & standard sizes (FR-26, FR-37). The volume of one piece comes from the dimensions. */
import { useCallback, useState, type FormEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listFailure, listProductSizes, saveProductSize } from '../api/lists.api';
import type { ProductSize } from '../types/lists.types';

import { EntryCells } from './EntryCells';
import styles from './MasterList.module.css';
import { ProductSizeDialog } from './ProductSizeDialog';
import { StatusDialog } from './StatusDialog';
import { useMasterList } from './useMasterList';

type Popup = { kind: 'form'; size?: ProductSize } | { kind: 'status'; size: ProductSize };
type Filters = { product: string; species: string; status: 'active' | 'inactive' | 'all' };

const START: Filters = { product: '', species: '', status: 'active' };

export function ProductSizesPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const canUpdate = usePermission('users-settings', 'U');
  const load = useCallback(() => listProductSizes(), []);
  const list = useMasterList<ProductSize, Popup>(load, canRead);
  const [draft, setDraft] = useState<Filters>(START);
  const [filters, setFilters] = useState<Filters>(START);
  const { popup } = list;

  const products = [...new Set(list.rows.map((s) => s.product))];
  const species = [...new Set(list.rows.flatMap((s) => (s.species ? [s.species] : [])))];
  const rows = list.rows.filter(
    (s) =>
      (!filters.product || s.product === filters.product) &&
      // A size for every species is also a size of the chosen one.
      (!filters.species || !s.species || s.species === filters.species) &&
      (filters.status === 'all' || s.active === (filters.status === 'active')),
  );

  const apply = (e: FormEvent) => {
    e.preventDefault();
    setFilters(draft);
  };
  const toggle = async (size: ProductSize) => {
    const active = !size.active;
    try {
      await saveProductSize({ ...size, active }, size.id, size.species);
    } catch (err) {
      list.setFailure(t(`masterData.lists.errors.${listFailure(err)}`));
      throw err;
    }
    list.setMessage(t(active ? 'masterData.lists.reactivated' : 'masterData.lists.deactivated', { name: size.code }));
    void list.reload();
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.products.crumb') },
        ]}
        title={t('masterData.products.title')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => list.open({ kind: 'form' })}>
              {t('masterData.products.add')}
            </Button>
          )
        }
      />
      <form className={styles.filters} onSubmit={apply}>
        <SelectField
          label={t('masterData.products.type')}
          value={draft.product}
          onChange={(e) => setDraft({ ...draft, product: e.target.value })}
          options={[{ value: '', label: t('common.all') }, ...products.map((p) => ({ value: p, label: p }))]}
        />
        <SelectField
          label={t('masterData.products.species')}
          value={draft.species}
          onChange={(e) => setDraft({ ...draft, species: e.target.value })}
          options={[{ value: '', label: t('common.all') }, ...species.map((s) => ({ value: s, label: s }))]}
        />
        <SelectField
          label={t('masterData.products.col.status')}
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value as Filters['status'] })}
          options={[
            { value: 'active', label: t('masterData.species.active') },
            { value: 'inactive', label: t('masterData.species.inactive') },
            { value: 'all', label: t('common.all') },
          ]}
        />
        <Button type="submit">{t('masterData.products.apply')}</Button>
      </form>
      <div aria-live="polite" className={styles.message}>
        {list.message && <Callout tone="ok">{list.message}</Callout>}
      </div>

      {list.error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {!list.error && (
        <DataTable
          caption={t('masterData.products.title')}
          minWidth={900}
          empty={
            <EmptyState icon="box" title={list.items === null ? t('common.loading') : t('masterData.products.empty')} />
          }
        >
          <thead>
            <tr>
              {(['code', 'product', 'thickness', 'width', 'length', 'volume', 'unit', 'status'] as const).map((c) => (
                <th key={c} scope="col">
                  {t(`masterData.products.col.${c}`)}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.active ? undefined : styles.inactive}>
                <td className={tableStyles.mono}>{s.code}</td>
                <td>
                  {s.product}
                  {s.species && <span className={tableStyles.sub}>{s.species}</span>}
                </td>
                <td>{s.thicknessMm ?? '-'}</td>
                <td>{s.widthMm ?? '-'}</td>
                <td>{s.lengthMm ?? '-'}</td>
                <td>{s.volumeM3 === undefined ? '-' : s.volumeM3.toFixed(4)}</td>
                <td>{s.unitSymbol}</td>
                <EntryCells
                  name={s.code}
                  active={s.active}
                  canUpdate={canUpdate}
                  onEdit={() => list.open({ kind: 'form', size: s })}
                  onStatus={() => list.open({ kind: 'status', size: s })}
                />
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {popup?.kind === 'form' && (
        <ProductSizeDialog
          size={popup.size}
          onClose={list.close}
          onSaved={(code) => {
            list.setMessage(t('masterData.lists.saved', { name: code }));
            void list.reload();
          }}
        />
      )}
      {popup?.kind === 'status' && (
        <StatusDialog
          name={popup.size.code}
          active={popup.size.active}
          errorText={list.failure || undefined}
          onClose={list.close}
          onConfirm={() => toggle(popup.size)}
        />
      )}
    </div>
  );
}
