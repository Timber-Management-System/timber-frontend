'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { Badge } from '@/shared/components/ui/Badge';

import { useWorkOrders } from '../hooks/useWorkOrders';
import { WorkOrderFormDialog } from './WorkOrderFormDialog';
import { WorkOrderDetailsDialog } from './WorkOrderDetailsDialog';

import type {
  FellingWorkOrder,
  FellingWorkOrderCreateInput,
} from '../types/work-orders.types';

import styles from './WorkOrdersPage.module.css';

export function WorkOrdersPage() {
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
      setFilterError('From date cannot be later than To date.');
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
        label: 'View',
        icon: 'eye',
        onSelect: () => setSelectedRecord(item),
      },
      {
        label: 'Edit',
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
          <h1 className={styles.title}>Felling Work Orders</h1>
        </div>

        <Button
          leftIcon={<Icon name="plus" />}
          onClick={() => setShowAddForm(true)}
        >
          Add Felling Work Order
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
              Scheduled Date From
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              Scheduled Date To
              <input
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              Site
              <input
                type="text"
                placeholder="Enter site"
                value={site}
                onChange={(event) => setSite(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              Assigned Team
              <input
                type="text"
                placeholder="Enter assigned team"
                value={assignedTeam}
                onChange={(event) => setAssignedTeam(event.target.value)}
              />
            </label>

            <label className={styles.filterField}>
              Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option value="">All statuses</option>
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </label>

            <label className={styles.filterField}>
              Work Order ID
              <input
                type="text"
                placeholder="Enter work order ID"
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
              Search
            </Button>

            <Button variant="secondary" onClick={handleReset}>
              Reset
            </Button>
          </div>
        </form>
      </div>

      <div className={styles.card}>
        {loading && <p className={styles.muted}>Loading work orders...</p>}

        {error && (
          <p role="alert">Could not load work orders.</p>
        )}

        {!loading && !error && (
          <>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Work Order ID</th>
                    <th>Scheduled Date</th>
                    <th>Site</th>
                    <th>Assigned Team</th>
                    <th>Equipment</th>
                    <th>Supervisor</th>
                    <th>Status</th>
                    <th>Actions</th>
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
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <RowMenu
                          label={`Actions for ${item.workOrderId}`}
                          items={actionsFor(item)}
                        />
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={9}>No work orders found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className={styles.muted}>
              Total work orders: {filteredItems.length}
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