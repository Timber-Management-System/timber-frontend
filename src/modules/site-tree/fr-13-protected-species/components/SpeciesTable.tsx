'use client';

import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useSpecies } from '../hooks/useSpecies';
import type {
  ProtectedSpecies,
  SpeciesInput,
  SpeciesStatus,
} from '../types/species';

import { SpeciesFormDialog } from './SpeciesFormDialog';
import styles from './SpeciesTable.module.css';

const AREA: Area = 'trees-felling';
const PAGE_SIZE = 10;

const STATUS_TONE: Record<SpeciesStatus, BadgeTone> = {
  PROTECTED: 'crit',
  RESTRICTED: 'warn',
};

type Popup = { kind: 'create' } | { kind: 'edit'; item: ProtectedSpecies } | null;

export function SpeciesTable() {
  const t = useT();
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SpeciesStatus | ''>('');
  const [page, setPage] = useState(1);
  const { species, loading, add, update } = useSpecies(search, statusFilter);
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  function handleSearch(e: { target: { value: string } }) {
    setSearch(e.target.value);
    setPage(1);
  }

  function handleStatus(e: { target: { value: string } }) {
    setStatusFilter(e.target.value as SpeciesStatus | '');
    setPage(1);
  }

  async function handleAdd(input: SpeciesInput) {
    const errorKey = await add(input);
    if (!errorKey) {
      setMessage(t('speciesPage.addedMsg', { name: input.name.trim() }));
    }
    return errorKey;
  }

  async function handleEdit(item: ProtectedSpecies, input: SpeciesInput) {
    const errorKey = await update(item.id, input);
    if (!errorKey) {
      setMessage(t('speciesPage.updatedMsg', { name: input.name.trim() }));
    }
    return errorKey;
  }

  const totalPages = Math.max(1, Math.ceil(species.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const rows = species.slice(start, start + PAGE_SIZE);
  const from = species.length === 0 ? 0 : start + 1;
  const to = start + rows.length;

  const statusOptions = [
    { value: '', label: t('speciesPage.allStatuses') },
    { value: 'PROTECTED', label: t('speciesPage.status.protected') },
    { value: 'RESTRICTED', label: t('speciesPage.status.restricted') },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('speciesPage.title') },
        ]}
        title={t('speciesPage.title')}
        description={t('speciesPage.description')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
              {t('speciesPage.add')}
            </Button>
          )
        }
      />

      <div className={styles.banner}>{t('speciesPage.banner')}</div>

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <div className={styles.filters}>
        <TextField
          label={t('speciesPage.searchLabel')}
          value={search}
          onChange={handleSearch}
        />
        <SelectField
          label={t('speciesPage.col.status')}
          options={statusOptions}
          value={statusFilter}
          onChange={handleStatus}
        />
      </div>

      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('common.loading')}</p>}
        {!loading && species.length === 0 && (
          <p className={styles.muted}>{t('common.noRecords')}</p>
        )}
        {!loading && species.length > 0 && (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('speciesPage.col.name')}</th>
                    <th scope="col">{t('speciesPage.col.scientificName')}</th>
                    <th scope="col">{t('speciesPage.col.status')}</th>
                    <th scope="col">{t('speciesPage.col.authority')}</th>
                    <th scope="col" className={styles.num}>
                      {t('speciesPage.col.treesFlagged')}
                    </th>
                    <th scope="col">{t('speciesPage.col.updatedAt')}</th>
                    <th scope="col">
                      <span className="sr-only">{t('common.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td className={styles.name}>{item.name}</td>
                      <td className={styles.scientific}>{item.scientificName || '—'}</td>
                      <td>
                        <Badge tone={STATUS_TONE[item.status]}>
                          {t(`speciesPage.status.${item.status.toLowerCase()}`)}
                        </Badge>
                      </td>
                      <td>{t(`speciesPage.authority.${item.authority.toLowerCase()}`)}</td>
                      <td className={styles.num}>{item.treesFlagged}</td>
                      <td>{formatDate(item.updatedAt, locale)}</td>
                      <td className={styles.actions}>
                        {canEdit && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => open({ kind: 'edit', item })}
                          >
                            {t('common.edit')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.footer}>
              <span>
                {t('speciesPage.showing', { from, to, total: species.length })}
              </span>
              <div className={styles.pager}>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  {t('common.prev')}
                </Button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant={n === currentPage ? 'primary' : 'secondary'}
                    onClick={() => setPage(n)}
                  >
                    {n}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                >
                  {t('common.next')}
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {popup?.kind === 'create' && (
        <SpeciesFormDialog onSubmit={handleAdd} onClose={() => setPopup(null)} />
      )}

      {popup?.kind === 'edit' && (
        <SpeciesFormDialog
          item={popup.item}
          onSubmit={(input) => handleEdit(popup.item, input)}
          onClose={() => setPopup(null)}
        />
      )}
    </div>
  );
}