'use client';

import { useState } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { useRouter } from 'next/navigation';
import { FelledTreeForm } from './FelledTreeForm';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { createFelledTree } from '../api/felled-trees.api';
import type { FelledTreeCreateInput } from '../types/felled-trees.types';
import { FelledTreeDetails } from './FelledTreeDetails';
import type { FelledTree } from '../types/felled-trees.types';

import { useFelledTrees } from '../hooks/useFelledTrees';
import { updateFelledTree } from '../api/felled-trees.api';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { Badge } from '@/shared/components/ui/Badge';

import styles from './FelledTreesPage.module.css';

export function FelledTreesPage() {
  const t = useT();
  const [showAddForm, setShowAddForm] = useState(false);
  const router = useRouter();
  const [selectedRecord, setSelectedRecord] =
  useState<FelledTree | null>(null);
  const [editingRecord, setEditingRecord] =
  useState<FelledTree | null>(null);
  const { items, loading, error, setItems } = useFelledTrees();
  const canCreate = usePermission('trees-felling', 'C');
  const canEdit = usePermission('trees-felling', 'U');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [treeId, setTreeId] = useState('');
  const [status, setStatus] = useState('');
  const [recordId, setRecordId] = useState('');

  // Store applied filter values.
  const [appliedFilters, setAppliedFilters] = useState({
    dateFrom: '',
    dateTo: '',
    siteLocation: '',
    treeId: '',
    status: '',
    recordId: '',
  });


  // Store date validation error.
  const [filterError, setFilterError] = useState('');

  // Save a new record and update the list
  async function handleCreateRecord(values: FelledTreeCreateInput) {
    const newRecord = await createFelledTree(values);

    setItems((previous) => [...previous, newRecord]);

    handleReset();
    setShowAddForm(false);
  }

  // Update the selected record
  async function handleUpdateRecord(values: FelledTreeCreateInput) {
    if (!editingRecord) return;

    const updatedRecord = await updateFelledTree(
      editingRecord.id,
      values,
    );

    if (!updatedRecord) {
      throw new Error('Record not found.');
    }

    setItems((previous) =>
      previous.map((item) =>
        item.id === updatedRecord.id ? updatedRecord : item,
      ),
    );

    setSelectedRecord(updatedRecord);
    setEditingRecord(null);
  }

  // Validate and apply selected filters.
  function handleSearch() {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setFilterError(t('felledTrees.dateError'));
      return;
    }

    setFilterError('');

    setAppliedFilters({
      dateFrom,
      dateTo,
      siteLocation: siteLocation.trim(),
      treeId: treeId.trim(),
      status,
      recordId: recordId.trim(),
    });
  }

  // Clear all filter values.
  function handleReset() {
    setDateFrom('');
    setDateTo('');
    setSiteLocation('');
    setTreeId('');
    setStatus('');
    setRecordId('');
    setFilterError('');

    setAppliedFilters({
      dateFrom: '',
      dateTo: '',
      siteLocation: '',
      treeId: '',
      status: '',
      recordId: '',
    });
  }

  // Filter records using the applied filter values.
  const filteredItems = items.filter((item) => {
    return (
      (!appliedFilters.dateFrom ||
        item.fellingDate >= appliedFilters.dateFrom) &&
      (!appliedFilters.dateTo ||
        item.fellingDate <= appliedFilters.dateTo) &&
      (!appliedFilters.siteLocation ||
        item.siteLocation.toLowerCase().includes(
          appliedFilters.siteLocation.toLowerCase()
        )) &&
      (!appliedFilters.treeId ||
        item.treeId.toLowerCase().includes(
          appliedFilters.treeId.toLowerCase()
        )) &&
      (!appliedFilters.status ||
        item.status === appliedFilters.status) &&
      (!appliedFilters.recordId ||
        item.recordId.toLowerCase().includes(
          appliedFilters.recordId.toLowerCase()
        ))
    );
  });
    function actionsFor(item: FelledTree): RowMenuItem[] {
    const actions: RowMenuItem[] = [
      {
        label: t('felledTrees.view'),
        icon: 'eye',
        onSelect: () => setSelectedRecord(item),
      },
    ];

    if (canEdit) {
      actions.push({
        label: t('felledTrees.editAction'),
        icon: 'edit',
        onSelect: () => setEditingRecord(item),
      });
    }

    return actions;
  }

return (
  <section className={styles.page} aria-labelledby="felled-trees-title">
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>FR-16</p>
          <h1 id="felled-trees-title" className={styles.title}>
            {t('felledTrees.title')}
          </h1>
        </div>

        {canCreate && (
          <Button
          leftIcon={<Icon name="plus" />}
          onClick={() => setShowAddForm(true)}
          >
            {t('felledTrees.add')}
          </Button>
        )}
      </header>

      <div className={styles.filterCard}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            handleSearch();
          }}
  >
      <div className={styles.filterGrid}>
        <label className={styles.filterField}>
          {t('felledTrees.dateFrom')}
          <input
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
          />
        </label>

        <label className={styles.filterField}>
          {t('felledTrees.dateTo')}
          <input
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
          />
        </label>

        <label className={styles.filterField}>
          {t('felledTrees.siteLocation')}
          <input
            type="text"
            placeholder={t("felledTrees.sitePlaceholder")}
            value={siteLocation}
            onChange={(event) => setSiteLocation(event.target.value)}
          />
        </label>

        <label className={styles.filterField}>
          {t('felledTrees.treeId')}
          <input
            type="text"
            placeholder={t("felledTrees.treePlaceholder")}
            value={treeId}
            onChange={(event) => setTreeId(event.target.value)}
          />
        </label>

        <label className={styles.filterField}>
          {t('felledTrees.status')}
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">{t('felledTrees.allStatuses')}</option>
            <option value="PENDING">{t('felledTrees.pending')}</option>
            <option value="COMPLETED">{t('felledTrees.completed')}</option>
          </select>
        </label>

        <label className={styles.filterField}>
          {t('felledTrees.recordId')}
          <input
            type="text"
            placeholder={t("felledTrees.recordPlaceholder")}
            value={recordId}
            onChange={(event) => setRecordId(event.target.value)}
          />
        </label>
      </div>

    {filterError && (
      <p className={styles.filterError} role="alert">
        {filterError}
      </p>
    )}

    <div className={styles.filterActions}>
      <Button
        type="submit"
        variant="secondary"
        leftIcon={<Icon name="search" />}
      >
        {t('felledTrees.search')}
      </Button>

      <Button
        variant="secondary"
        onClick={handleReset}
      >
        {t('felledTrees.reset')}
      </Button>
    </div>
  </form>
</div>

      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('felledTrees.loading')}</p>}

        {Boolean(error) && (
          <p role="alert">{t('felledTrees.loadError')}</p>
        )}

        {!loading && !error && (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t("felledTrees.number")}</th>
                    <th scope="col">{t("felledTrees.recordId")}</th>
                    <th scope="col">{t("felledTrees.fellingDate")}</th>
                    <th scope="col">{t("felledTrees.siteLocation")}</th>
                    <th scope="col">{t("felledTrees.treeId")}</th>
                    <th scope="col">{t("felledTrees.actualDimensions")}</th>
                    <th scope="col">{t("felledTrees.fellingTeam")}</th>
                    <th scope="col">{t("felledTrees.status")}</th>
                    <th scope="col">{t("felledTrees.actions")}</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredItems.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>

                      <td className={styles.ref}>
                        {item.recordId}
                      </td>

                      <td>{item.fellingDate}</td>
                      <td>{item.siteLocation}</td>

                      <td className={styles.ref}>
                        {item.treeId}
                      </td>

                      <td>
                        {item.actualLength} m / {item.actualDiameter} cm
                      </td>

                      <td>{item.fellingTeam}</td>

                      <td>
                        <Badge tone={item.status === 'COMPLETED' ? 'ok' : 'warn'}>
                          {item.status === 'COMPLETED' ? t('felledTrees.completed') : t('felledTrees.pending')}
                        </Badge>
                      </td>

                      <td>
                        <RowMenu
                          label={`${t("felledTrees.actionsFor")} ${item.recordId}`}
                          items={actionsFor(item)}
                        />
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={9}>{t('felledTrees.noRecords')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className={styles.muted}>
              {t('felledTrees.totalRecords')} {filteredItems.length}
            </p>
          </>
        )}
      </div>

      {selectedRecord && !editingRecord && (
        <FelledTreeDetails
          record={selectedRecord}
          onBack={() => setSelectedRecord(null)}
          onEdit={canEdit ? () => setEditingRecord(selectedRecord) : undefined}
          onManageLogs={() =>
            router.push(
           `/felling/log-tags?treeId=${encodeURIComponent(selectedRecord.treeId)}&permitId=${encodeURIComponent(selectedRecord.permitId)}`
           )
          }
        />
      )}

      {canEdit && editingRecord && (
        <FelledTreeForm
          mode="edit"
          initialValues={editingRecord}
          onSubmit={handleUpdateRecord}
          onCancel={() => setEditingRecord(null)}
        />
      )}
      {canCreate && showAddForm && (
        <FelledTreeForm
          mode="add"
          onSubmit={handleCreateRecord}
          onCancel={() => setShowAddForm(false)}
        />
      )}
    </section>
  );
}