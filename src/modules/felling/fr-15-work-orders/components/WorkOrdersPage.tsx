
'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useWorkOrders } from '../hooks/useWorkOrders';
import { WorkOrderFormDialog } from './WorkOrderFormDialog';
import { WorkOrderDetailsDialog } from './WorkOrderDetailsDialog';

import type {
  FellingWorkOrder,
  FellingWorkOrderCreateInput,
} from '../types/work-orders.types';

import styles from './WorkOrdersPage.module.css';

export function WorkOrdersPage() {
  const t = useT();

  const { items, loading, error, addWorkOrder, editWorkOrder } =
    useWorkOrders();

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRecord, setEditingRecord] =
    useState<FellingWorkOrder | null>(null);
  const [selectedRecord, setSelectedRecord] =
    useState<FellingWorkOrder | null>(null);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [site, setSite] = useState('');
  const [assignedTeam, setAssignedTeam] = useState('');
  const [status, setStatus] = useState('');
  const [workOrderId, setWorkOrderId] = useState('');

  const [appliedFilters, setAppliedFilters] = useState({
    dateFrom: '',
    dateTo: '',
    site: '',
    assignedTeam: '',
    status: '',
    workOrderId: '',
  });

  const [filterError, setFilterError] = useState('');

  async function handleCreate(data: FellingWorkOrderCreateInput) {
    await addWorkOrder(data);
    setShowAddForm(false);
  }

  async function handleUpdate(data: FellingWorkOrderCreateInput) {
    if (!editingRecord) return;

    await editWorkOrder(editingRecord.id, data);
    setEditingRecord(null);
  }

  function handleSearch() {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setFilterError(t('fellingWorkOrders.filters.dateRangeError'));
      return;
    }

    setFilterError('');

    setAppliedFilters({
      dateFrom,
      dateTo,
      site: site.trim(),
      assignedTeam: assignedTeam.trim(),
      status,
      workOrderId: workOrderId.trim(),
    });
  }

  function handleReset() {
    setDateFrom('');
    setDateTo('');
    setSite('');
    setAssignedTeam('');
    setStatus('');
    setWorkOrderId('');
    setFilterError('');

    setAppliedFilters({
      dateFrom: '',
      dateTo: '',
      site: '',
      assignedTeam: '',
      status: '',
      workOrderId: '',
    });
  }

  const filteredItems = items.filter((item) => {
    return (
      (!appliedFilters.dateFrom ||
        item.scheduledDate >= appliedFilters.dateFrom) &&
      (!appliedFilters.dateTo ||
        item.scheduledDate <= appliedFilters.dateTo) &&
      (!appliedFilters.site ||
        item.site.toLowerCase().includes(appliedFilters.site.toLowerCase())) &&
      (!appliedFilters.assignedTeam ||
        item.assignedTeam
          .toLowerCase()
          .includes(appliedFilters.assignedTeam.toLowerCase())) &&
      (!appliedFilters.status || item.status === appliedFilters.status) &&
      (!appliedFilters.workOrderId ||
        item.workOrderId
          .toLowerCase()
          .includes(appliedFilters.workOrderId.toLowerCase()))
    );
  });

  function actionsFor(item: FellingWorkOrder): RowMenuItem[] {
    return [
      {
        label: t('fellingWorkOrders.table.view'),
        icon: 'eye',
        onSelect: () => setSelectedRecord(item),
      },
      {
        label: t('fellingWorkOrders.table.edit'),
        icon: 'edit',
        onSelect: () => setEditingRecord(item),
      },
    ];
  }

  return (
    <section className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>FR-15</p>
          <h1 className={styles.title}>
            {t('fellingWorkOrders.page.title')}
          </h1>
        </div>

        <Button
          leftIcon={<Icon name="plus" />}
          onClick={() => setShowAddForm(true)}
        >
          {t('fellingWorkOrders.page.addButton')}
        </Button>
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
              {t('fellingWorkOrders.filters.dateFrom')}
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              {t('fellingWorkOrders.filters.dateTo')}
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              {t('fellingWorkOrders.filters.site')}
              <input
                type="text"
                placeholder={t('fellingWorkOrders.filters.sitePlaceholder')}
                value={site}
                onChange={(event) => setSite(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              {t('fellingWorkOrders.filters.assignedTeam')}
              <input
                type="text"
                placeholder={t(
                  'fellingWorkOrders.filters.assignedTeamPlaceholder',
                )}
                value={assignedTeam}
                onChange={(event) => setAssignedTeam(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              {t('fellingWorkOrders.filters.status')}
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">
                  {t('fellingWorkOrders.filters.allStatuses')}
                </option>
                <option value="Planned">
                  {t('fellingWorkOrders.filters.planned')}
                </option>
                <option value="In Progress">
                  {t('fellingWorkOrders.filters.inProgress')}
                </option>
                <option value="Completed">
                  {t('fellingWorkOrders.filters.completed')}
                </option>
              </select>
            </label>

            <label className={styles.filterField}>
              {t('fellingWorkOrders.filters.workOrderId')}
              <input
                type="text"
                placeholder={t(
                  'fellingWorkOrders.filters.workOrderIdPlaceholder',
                )}
                value={workOrderId}
                onChange={(event) => setWorkOrderId(event.target.value)}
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
              {t('fellingWorkOrders.filters.search')}
            </Button>

            <Button variant="secondary" onClick={handleReset}>
              {t('fellingWorkOrders.filters.reset')}
            </Button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        {loading && (
          <p className={styles.muted}>
            {t('fellingWorkOrders.page.loading')}
          </p>
        )}

        {error && (
          <p role="alert">
            {t('fellingWorkOrders.page.loadError')}
          </p>
        )}

        {!loading && !error && (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t('fellingWorkOrders.table.number')}</th>
                    <th>{t('fellingWorkOrders.table.workOrderId')}</th>
                    <th>{t('fellingWorkOrders.table.scheduledDate')}</th>
                    <th>{t('fellingWorkOrders.table.site')}</th>
                    <th>{t('fellingWorkOrders.table.assignedTeam')}</th>
                    <th>{t('fellingWorkOrders.table.equipment')}</th>
                    <th>{t('fellingWorkOrders.table.supervisor')}</th>
                    <th>{t('fellingWorkOrders.table.status')}</th>
                    <th>{t('fellingWorkOrders.table.actions')}</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredItems.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td className={styles.ref}>{item.workOrderId}</td>
                      <td>{item.scheduledDate}</td>
                      <td>{item.site}</td>
                      <td>{item.assignedTeam}</td>
                      <td>{item.equipment.join(', ')}</td>
                      <td>{item.supervisor}</td>
                      <td>
                        <span
                          className={`${styles.status} ${
                            item.status === 'Completed'
                              ? styles.completed
                              : item.status === 'In Progress'
                                ? styles.inProgress
                                : styles.planned
                          }`}
                        >
                          {item.status === 'Completed'
                            ? t('fellingWorkOrders.filters.completed')
                            : item.status === 'In Progress'
                              ? t('fellingWorkOrders.filters.inProgress')
                              : t('fellingWorkOrders.filters.planned')}
                        </span>
                      </td>
                      <td>
                        <RowMenu
                          label={t(
                            'fellingWorkOrders.page.actionsLabel',
                            { workOrderId: item.workOrderId },
                          )}
                          items={actionsFor(item)}
                        />
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={9}>
                        {t('fellingWorkOrders.page.empty')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className={styles.muted}>
              {t('fellingWorkOrders.page.totalCount', {
                count: filteredItems.length,
              })}
            </p>
          </>
        )}
      </div>

      {showAddForm && (
        <WorkOrderFormDialog
          onClose={() => setShowAddForm(false)}
          onSaved={handleCreate}
        />
      )}

      {editingRecord && (
        <WorkOrderFormDialog
          item={editingRecord}
          onClose={() => setEditingRecord(null)}
          onSaved={handleUpdate}
        />
      )}

      {selectedRecord && (
        <WorkOrderDetailsDialog
          item={selectedRecord}
          onClose={() => setSelectedRecord(null)}
        />
      )}
    </section>
  );
}
