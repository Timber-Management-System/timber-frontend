'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { SelectField } from '@/shared/components/ui/SelectField';
import { RowMenu } from '@/shared/components/ui/RowMenu';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Callout } from '@/shared/components/ui/Callout';
import { Badge } from '@/shared/components/ui/Badge';
import { Stepper } from '@/shared/components/ui/Stepper';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { StatCard } from '@/shared/components/ui/StatCard';

import {
  availableLogs,
  getOrders,
  logs,
  nextId,
  saveOrder,
  volume,
  resetDemo,
} from '../api/processingApi';

import type {
  Order,
  Output,
  OrderStatus,
} from '../types/processing.types';

import s from './Processing.module.css';


// ==================================================
// Constants and Helpers
// ==================================================

const base = '/sawmill/processing-orders';

const fmt = (n: number) => n.toFixed(3);

const statuses: OrderStatus[] = [
  'Draft',
  'Not Started',
  'In progress',
  'Completed',
];

const byProducts = [
  'chips',
  'sawdust',
  'offcuts',
];

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function statusLabel(status: string) {
  return status === 'In progress'
    ? 'In Progress'
    : status;
}

function formatProduct(product: string) {
  if (product.startsWith('By-product: ')) {
    return `By-product: ${capitalize(
      product.replace('By-product: ', '')
    )}`;
  }

  return product;
}

function today() {
  const now = new Date();

  return new Date(
    now.getTime() - now.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}


// ==================================================
// Status Badge
// ==================================================

function StatusBadge({
  status,
}: {
  status: string;
}) {
  return (
    <Badge
      tone={
        status === 'Completed'
          ? 'ok'
          : status === 'In progress'
            ? 'warn'
            : 'neutral'
      }
    >
      {statusLabel(status)}
    </Badge>
  );
}


// ==================================================
// Page Layout
// ==================================================

function Frame({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className={s.root}>
      <div className={s.body}>
        {children}
      </div>
    </main>
  );
}


// ==================================================
// Search Field
// ==================================================

function SearchField({
  label,
  placeholder,
  query,
  onChange,
  onSearch,
}: {
  label: string;
  placeholder: string;
  query: string;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
}) {
  return (
    <div className={s.search}>
      <input
        aria-label={label}
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          onChange(e.target.value);

          if (!e.target.value.trim()) {
            onSearch('');
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSearch(query.trim());
          }
        }}
      />

      <Button
        type="button"
        variant="primary"
        leftIcon={<Icon name="search" size={18} />}
        onClick={() => onSearch(query.trim())}
      >
        Search
      </Button>
    </div>
  );
}


// ==================================================
// Order Details
// ==================================================

function OrderDetails({
  order,
}: {
  order: Order;
}) {
  return (
    <dl className={s.dialogDetails}>
      <div>
        <dt>Order ID</dt>
        <dd>{order.id}</dd>
      </div>

      <div>
        <dt>Status</dt>
        <dd>
          <StatusBadge status={order.status} />
        </dd>
      </div>

      <div>
        <dt>Processing date</dt>
        <dd>{order.date || 'Not specified'}</dd>
      </div>

      <div>
        <dt>Processing location</dt>
        <dd>{order.location || 'Not specified'}</dd>
      </div>

      <div>
        <dt>Operator</dt>
        <dd>{order.operator || 'Not specified'}</dd>
      </div>

      <div>
        <dt>Input logs</dt>
        <dd>{order.logIds.length}</dd>
      </div>

      <div>
        <dt>Total input volume</dt>
        <dd>{fmt(volume(order.logIds))} m³</dd>
      </div>
    </dl>
  );
}


// ==================================================
// Responsive Input Logs Table
// ==================================================

function InputLogsTable({
  logIds,
}: {
  logIds: string[];
}) {
  return (
    <div className={`${s.table} ${s.responsiveTable}`}>
      <table aria-label="Input logs">
        <thead>
          <tr>
            <th>#</th>
            <th>Log ID</th>
            <th>Species</th>
            <th>Volume (m³)</th>
          </tr>
        </thead>

        <tbody>
          {logIds.map((id, index) => (
            <tr key={id}>
              <td data-label="Number">
                {index + 1}
              </td>

              <td data-label="Log ID">
                {id}
              </td>

              <td data-label="Species">
                {logs[id]?.species ?? 'Unknown'}
              </td>

              <td data-label="Volume">
                {fmt(logs[id]?.volume ?? 0)} m³
              </td>
            </tr>
          ))}

          {!logIds.length && (
            <tr>
              <td
                colSpan={4}
                className={s.emptyState}
              >
                No logs selected.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}


// ==================================================
// Responsive Recorded Output Table
// ==================================================

function OutputTable({
  outputs,
  onEdit,
  onRemove,
}: {
  outputs: Output[];
  onEdit?: (output: Output) => void;
  onRemove?: (output: Output) => void;
}) {
  const editable = Boolean(onEdit || onRemove);

  return (
    <div className={`${s.table} ${s.responsiveTable}`}>
      <table aria-label="Recorded outputs">
        <thead>
          <tr>
            <th>Product</th>
            <th>Grade</th>
            <th>Dimensions (mm)</th>
            <th>Quantity</th>
            <th>Volume (m³)</th>

            {editable && <th>Actions</th>}
          </tr>
        </thead>

        <tbody>
          {outputs.map((output) => (
            <tr key={output.id}>
              <td data-label="Product">
                {formatProduct(output.product)}
              </td>

              <td data-label="Grade">
                {output.grade}
              </td>

              <td data-label="Dimensions">
                {output.grade === 'N/A'
                  ? 'N/A'
                  : `${output.length} × ${output.width} × ${output.thickness}`}
              </td>

              <td data-label="Quantity">
                {output.grade === 'N/A'
                  ? 'N/A'
                  : `${output.quantity} pcs`}
              </td>

              <td data-label="Volume">
                {fmt(output.volume)} m³
              </td>

              {editable && (
                <td data-label="Actions">
                  <div className={s.tableActions}>
                    {onEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onEdit(output)}
                      >
                        Edit
                      </Button>
                    )}

                    {onRemove && (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => onRemove(output)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}

          {!outputs.length && (
            <tr>
              <td
                colSpan={editable ? 6 : 5}
                className={s.emptyState}
              >
                No outputs recorded.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}


// ==================================================
// Production Summary
// ==================================================

function ProductionSummary({
  order,
}: {
  order: Order;
}) {
  const input = volume(order.logIds);

  const output = order.outputs.reduce(
    (sum, item) => sum + item.volume,
    0
  );

  const recovery = input
    ? (output / input) * 100
    : 0;

  const loss = Math.max(0, input - output);

  return (
    <div className={s.summaryGrid}>
      <div className={s.summaryItem}>
        <span>Input volume</span>
        <strong>{fmt(input)} m³</strong>
      </div>

      <div className={s.summaryItem}>
        <span>Total output</span>
        <strong>{fmt(output)} m³</strong>
      </div>

      <div className={s.summaryItem}>
        <span>Recovery</span>
        <strong>{recovery.toFixed(1)}%</strong>
      </div>

      <div className={s.summaryItem}>
        <span>Unrecorded / process loss</span>
        <strong>{fmt(loss)} m³</strong>
      </div>
    </div>
  );
}


// ==================================================
// Processing Orders Dashboard
// ==================================================

export function Dashboard() {
  const [orders, setOrders] = useState<Order[]>([]);

  const [query, setQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('All');

  const [showReset, setShowReset] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const [selectedOrder, setSelectedOrder] =
    useState<Order | null>(null);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');


  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setOrders(getOrders());
      } catch {
        setError(
          'Unable to load processing orders. Try Reset Demo.'
        );
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);


  function refreshOrders() {
    setOrders(getOrders());
  }


  function closeOrder() {
    setSelectedOrder(null);
    refreshOrders();
  }


  function handleSaved(order: Order) {
    setShowNew(false);
    setSelectedOrder(null);

    refreshOrders();

    setFilter('All');
    setQuery('');
    setSearchQuery('');
    setError('');

    setMessage(
      order.status === 'Draft'
        ? 'Draft saved successfully.'
        : order.status === 'Completed'
          ? 'Processing order completed successfully.'
          : 'Processing order saved successfully.'
    );
  }


  // ---------- Reset Demo ----------

  function handleReset() {
    try {
      setOrders(resetDemo());

      setQuery('');
      setSearchQuery('');
      setFilter('All');

      setShowReset(false);
      setError('');

      setMessage(
        'Processing demo data has been reset successfully.'
      );
    } catch (e) {
      setError((e as Error).message);
      setMessage('');
      setShowReset(false);
    }
  }


  const visible = orders
    .filter(
      (order) =>
        (filter === 'All' || order.status === filter) &&
        `${order.id} ${order.date}`
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.id.localeCompare(a.id)
    );


  return (
    <Frame>
      <PageHeader
        breadcrumb={[
          { label: 'Production' },
          { label: 'Processing Orders' },
        ]}
        title="Processing Orders"
        description="Manage received timber through processing."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowReset(true);
                setMessage('');
                setError('');
              }}
            >
              Reset Demo
            </Button>

            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setMessage('');
                setShowNew(true);
              }}
            >
              New Order
            </Button>
          </>
        }
      />


      {message && (
        <div className={s.notice}>
          <Callout tone="ok">
            {message}
          </Callout>
        </div>
      )}

      {error && (
        <div className={s.notice}>
          <Callout tone="crit">
            {error}
          </Callout>
        </div>
      )}


      {/* Statistics */}

      <section className={s.stats}>
        <StatCard
          title="Draft"
          value={orders.filter(
            (order) => order.status === 'Draft'
          ).length}
          icon={<span aria-hidden="true">▤</span>}
          tone="neutral"
        />

        <StatCard
          title="Not Started"
          value={orders.filter(
            (order) => order.status === 'Not Started'
          ).length}
          icon={<span aria-hidden="true">○</span>}
          tone="info"
        />

        <StatCard
          title="In Progress"
          value={orders.filter(
            (order) => order.status === 'In progress'
          ).length}
          icon={<span aria-hidden="true">◷</span>}
          tone="warning"
        />

        <StatCard
          title="Completed"
          value={orders.filter(
            (order) => order.status === 'Completed'
          ).length}
          icon={<span aria-hidden="true">✓</span>}
          tone="success"
        />
      </section>


      {/* Orders Table */}

      <section className={s.panel}>
        <h2>Processing orders</h2>

        <SearchField
          label="Search orders"
          placeholder="Order ID or date"
          query={query}
          onChange={setQuery}
          onSearch={setSearchQuery}
        />

        <div className={s.tabs}>
          {['All', ...statuses].map((status) => (
            <Button
              key={status}
              type="button"
              variant="secondary"
              aria-pressed={filter === status}
              className={
                filter === status ? s.active : ''
              }
              onClick={() => setFilter(status)}
            >
              {statusLabel(status)} (
              {
                orders.filter(
                  (order) =>
                    status === 'All' ||
                    order.status === status
                ).length
              }
              )
            </Button>
          ))}
        </div>

        <div
          className={`${s.table} ${s.responsiveTable}`}
        >
          <table aria-label="Processing orders">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Input logs</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {visible.map((order) => (
                <tr key={order.id}>
                  <td data-label="Order ID">
                    <strong>{order.id}</strong>
                  </td>

                  <td data-label="Date">
                    {order.date || '—'}
                  </td>

                  <td data-label="Input logs">
                    {order.logIds.length} logs /{' '}
                    {fmt(volume(order.logIds))} m³
                  </td>

                  <td data-label="Status">
                    <StatusBadge status={order.status} />
                  </td>

                  <td data-label="Actions">
                    <RowMenu
                      label={`Actions for ${order.id}`}
                      items={[
                        {
                          label:
                            order.status === 'Completed'
                              ? 'View'
                              : order.status === 'Draft'
                                ? 'Edit'
                                : 'Continue',
                          icon:
                            order.status === 'Completed'
                              ? 'eye'
                              : 'edit',
                          onSelect: () => {
                            setMessage('');
                            setSelectedOrder(order);
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}

              {!visible.length && (
                <tr>
                  <td
                    colSpan={5}
                    className={s.emptyState}
                  >
                    No matching orders.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className={s.muted}>
          Showing {visible.length} of {orders.length} orders
          · Newest first
        </p>
      </section>


      {/* New Order */}

      {showNew && (
        <NewOrderDialog
          onClose={() => setShowNew(false)}
          onSaved={handleSaved}
        />
      )}


      {/* Edit Draft */}

      {selectedOrder?.status === 'Draft' && (
        <NewOrderDialog
          key={selectedOrder.id}
          initialOrder={selectedOrder}
          onClose={closeOrder}
          onSaved={handleSaved}
        />
      )}


      {/* Continue Processing */}

      {selectedOrder &&
        selectedOrder.status !== 'Draft' &&
        selectedOrder.status !== 'Completed' && (
          <ProcessingOrderDialog
            key={selectedOrder.id}
            initialOrder={selectedOrder}
            onClose={closeOrder}
            onSaved={handleSaved}
          />
        )}


      {/* View Completed Order */}

      {selectedOrder?.status === 'Completed' && (
        <OrderDetailsDialog
          order={selectedOrder}
          onClose={closeOrder}
        />
      )}


      {/* Reset Confirmation */}

      {showReset && (
        <Dialog
          open
          size="sm"
          title="Reset demo data?"
          description="Restore the original processing demo orders."
          onClose={() => setShowReset(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowReset(false)}
              >
                Cancel
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={handleReset}
              >
                Reset Demo
              </Button>
            </>
          }
        >
          <div className={s.resetContent}>
            <Callout tone="warn">
              Existing drafts, newly created orders and
              recorded outputs will be removed.
              This action cannot be undone.
            </Callout>

            <p className={s.muted}>
              FR-24 receipts and received logs
              will not be affected.
            </p>
          </div>
        </Dialog>
      )}
    </Frame>
  );
}


// ==================================================
// New Order / Edit Draft Dialog
// ==================================================

function NewOrderDialog({
  initialOrder,
  onClose,
  onSaved,
}: {
  initialOrder?: Order;
  onClose: () => void;
  onSaved: (order: Order) => void;
}) {
  const steps = [
    'Order details',
    'Select logs',
    'Review',
  ];

  const [step, setStep] = useState(
    Math.min(
      2,
      Math.max(0, initialOrder?.draftStep ?? 0)
    )
  );

  const [orderId] = useState(
    () => initialOrder?.id ?? nextId()
  );

  const [date, setDate] = useState(
    initialOrder?.date ?? today()
  );

  const [location, setLocation] = useState(
    initialOrder?.location ?? 'Sawmill A / Line 1'
  );

  const [operator, setOperator] = useState(
    initialOrder?.operator ?? 'A. Perera'
  );

  const [selected, setSelected] = useState<string[]>(
    initialOrder?.logIds ?? []
  );

  const [query, setQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [error, setError] = useState('');

  const [dirty, setDirty] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);

  const [stock, setStock] = useState<
    ReturnType<typeof availableLogs>
  >([]);

  const [orders, setOrders] = useState<Order[]>([]);


  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStock(availableLogs());
      setOrders(getOrders());
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);


  function reservationFor(id: string) {
    return orders.find(
      (order) =>
        order.id !== orderId &&
        order.status !== 'Draft' &&
        order.logIds.includes(id)
    );
  }


  const unavailableSelected = selected.filter(
    (id) =>
      !stock.some((log) => log.id === id) ||
      Boolean(reservationFor(id))
  );


  const selectableStock = [
    ...stock,

    ...selected
      .filter(
        (id) => !stock.some((log) => log.id === id)
      )
      .map((id) => ({
        id,
        species: logs[id]?.species ?? 'Unknown',
        volume: logs[id]?.volume ?? 0,
      })),
  ];


  const filteredStock = selectableStock.filter(
    (log) =>
      `${log.id} ${log.species}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
  );


  // ---------- Validation ----------

  function validateDetails() {
    if (
      !date ||
      !location.trim() ||
      !operator.trim()
    ) {
      setError('Complete all required fields.');
      return false;
    }

    return true;
  }


  function validateLogs() {
    if (!selected.length) {
      setError('Select at least one input log.');
      return false;
    }

    if (unavailableSelected.length) {
      setError(
        `Remove unavailable logs: ${unavailableSelected.join(', ')}.`
      );

      return false;
    }

    return true;
  }


  function nextStep() {
    setError('');

    if (step === 0 && !validateDetails()) {
      return;
    }

    if (step === 1 && !validateLogs()) {
      return;
    }

    setStep((current) =>
      Math.min(current + 1, 2)
    );
  }


  // ---------- Save Draft ----------

  function saveDraft() {
    try {
      const draft: Order = {
        id: orderId,
        date,
        location,
        operator,
        logIds: selected,
        status: 'Draft',
        outputs: [],
        draftStep: step,
      };

      saveOrder(draft);

      setDirty(false);

      onSaved(draft);
    } catch (e) {
      setError((e as Error).message);
    }
  }


  // ---------- Finalize Order ----------

  function submit() {
    setError('');

    if (!validateDetails()) {
      setStep(0);
      return;
    }

    if (!validateLogs()) {
      setStep(1);
      return;
    }

    try {
      const order: Order = {
        id: orderId,
        date,
        location,
        operator,
        logIds: selected,
        status: 'Not Started',
        outputs: [],
      };

      saveOrder(order);

      setDirty(false);

      onSaved(order);
    } catch (e) {
      setError((e as Error).message);

      setStock(availableLogs());
      setOrders(getOrders());
      setStep(1);
    }
  }


  function requestClose() {
    if (dirty) {
      setShowDiscard(true);
      return;
    }

    onClose();
  }


  return (
    <>
      <Dialog
        open
        size="lg"
        bodyTone="sections"
        eyebrow="FR-25 · PRODUCTION"
        title={
          initialOrder
            ? 'Edit Draft Order'
            : 'New Processing Order'
        }
        description={
          initialOrder
            ? initialOrder.id
            : 'Choose received logs and assign the processing team.'
        }
        onClose={requestClose}
        closeLabel="Close"
        subheader={
          <Stepper
            steps={steps}
            current={step}
            label="Processing order steps"
            completedLabel="Completed"
            onStepClick={(index) => {
              setError('');
              setStep(index);
            }}
          />
        }
        footerStart={
          <Button
            type="button"
            variant="ghost"
            onClick={requestClose}
          >
            Cancel
          </Button>
        }
        footer={
          <>
            {step > 0 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setError('');
                  setStep(step - 1);
                }}
              >
                Back
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={saveDraft}
            >
              Save as Draft
            </Button>

            {step < 2 ? (
              <Button
                type="button"
                onClick={nextStep}
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                onClick={submit}
              >
                Save Order
              </Button>
            )}
          </>
        }
      >
        <div className={`${s.root} ${s.dialogContent}`}>

          {initialOrder && (
            <Callout tone="info">
              You are editing a saved draft.
              Input logs are not reserved until the
              order is finalized.
            </Callout>
          )}

          {error && (
            <Callout tone="crit">
              {error}
            </Callout>
          )}


          {/* Step 1 — Order Details */}

          {step === 0 && (
            <FormSection
              number="01"
              title="Order details"
              columns={1}
              description="Enter the processing order information."
            >
              <div className={s.grid}>
                <TextField
                  label="Order ID"
                  readOnly
                  value={
                    initialOrder
                      ? orderId
                      : 'Generated on save'
                  }
                />

                <TextField
                  label="Processing date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setDirty(true);
                  }}
                />

                <SelectField
                  label="Processing location"
                  options={[
                    {
                      value: 'Sawmill A / Line 1',
                      label: 'Sawmill A / Line 1',
                    },
                  ]}
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Select location"
                  required
                />

                <SelectField
                  label="Operator"
                  options={[
                    { value: 'A. Perera', label: 'A. Perera' },
                    { value: 'S. Fernando', label: 'S. Fernando' },
                  ]}
                  value={operator}
                  onChange={(e) => {
                    setOperator(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Select operator"
                  required
                />
              </div>
            </FormSection>
          )}


          {/* Step 2 — Select Logs */}

          {step === 1 && (
            <FormSection
              number="02"
              title="Select input logs"
              columns={1}
              description="Only accepted logs from completed FR-24 receipts can be selected."
            >
              <Callout tone="info">
                Selecting logs in a draft does not
                reserve them. Logs are reserved only
                when the order is finalized.
              </Callout>

              {unavailableSelected.length > 0 && (
                <Callout tone="warn">
                  Some selected logs are no longer
                  available. Deselect them before
                  finalizing this order.
                </Callout>
              )}

              <SearchField
                label="Find logs"
                placeholder="Search Log ID or species"
                query={query}
                onChange={setQuery}
                onSearch={setSearchQuery}
              />

              <div
                className={`${s.table} ${s.responsiveTable}`}
              >
                <table aria-label="Available input logs">
                  <thead>
                    <tr>
                      <th>Select</th>
                      <th>Log ID</th>
                      <th>Species</th>
                      <th>Volume</th>
                      <th>Availability</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredStock.map((log) => {
                      const reserved = reservationFor(
                        log.id
                      );

                      const received = stock.some(
                        (item) => item.id === log.id
                      );

                      const unavailable =
                        !received || Boolean(reserved);

                      const checked = selected.includes(
                        log.id
                      );

                      return (
                        <tr
                          key={log.id}
                          className={
                            checked && unavailable
                              ? s.unavailableRow
                              : ''
                          }
                        >
                          <td data-label="Select log">
                            <input
                              type="checkbox"
                              aria-label={`Select ${log.id}`}
                              disabled={
                                unavailable && !checked
                              }
                              checked={checked}
                              onChange={(e) => {
                                setSelected((old) =>
                                  e.target.checked
                                    ? [...old, log.id]
                                    : old.filter(
                                        (id) => id !== log.id
                                      )
                                );

                                setDirty(true);
                                setError('');
                              }}
                            />
                          </td>

                          <td data-label="Log ID">
                            <strong>{log.id}</strong>
                          </td>

                          <td data-label="Species">
                            {log.species}
                          </td>

                          <td data-label="Volume">
                            {fmt(log.volume)} m³
                          </td>

                          <td data-label="Availability">
                            <div className={s.availability}>
                              <Badge
                                tone={
                                  unavailable
                                    ? 'warn'
                                    : 'ok'
                                }
                              >
                                {!received
                                  ? 'Unavailable'
                                  : reserved
                                    ? reserved.status === 'Completed'
                                      ? 'Consumed'
                                      : 'Reserved'
                                    : 'Received'}
                              </Badge>

                              {reserved && (
                                <span className={s.muted}>
                                  {reserved.id}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {!filteredStock.length && (
                      <tr>
                        <td
                          colSpan={5}
                          className={s.emptyState}
                        >
                          No matching logs found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className={s.total}>
                {selected.length} logs selected

                <p>
                  Total input volume:{' '}

                  <strong>
                    {fmt(volume(selected))} m³
                  </strong>
                </p>
              </div>
            </FormSection>
          )}


          {/* Step 3 — Review */}

          {step === 2 && (
            <FormSection
              number="03"
              title="Review order"
              columns={1}
              description="Confirm the order information before saving."
            >
              <dl className={s.dialogDetails}>
                <div>
                  <dt>Order ID</dt>
                  <dd>{orderId}</dd>
                </div>

                <div>
                  <dt>Processing date</dt>
                  <dd>{date || 'Not specified'}</dd>
                </div>

                <div>
                  <dt>Processing location</dt>
                  <dd>{location || 'Not specified'}</dd>
                </div>

                <div>
                  <dt>Operator</dt>
                  <dd>{operator || 'Not specified'}</dd>
                </div>

                <div>
                  <dt>Selected logs</dt>
                  <dd>{selected.length}</dd>
                </div>

                <div>
                  <dt>Total input volume</dt>
                  <dd>{fmt(volume(selected))} m³</dd>
                </div>

                <div>
                  <dt>Status after saving</dt>
                  <dd>
                    <StatusBadge status="Not Started" />
                  </dd>
                </div>
              </dl>

              <InputLogsTable logIds={selected} />

              {unavailableSelected.length > 0 && (
                <Callout tone="warn">
                  One or more selected logs are no
                  longer available. Return to the
                  log selection step to update them.
                </Callout>
              )}

              <Callout tone="info">
                Save Order will finalize this order
                as Not Started and reserve its input
                logs. Save as Draft will keep the
                order editable without reserving logs.
              </Callout>
            </FormSection>
          )}
        </div>
      </Dialog>


      {/* Discard Changes Confirmation */}

      {showDiscard && (
        <Dialog
          open
          size="sm"
          title="Discard unsaved changes?"
          onClose={() => setShowDiscard(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowDiscard(false)}
              >
                Keep Editing
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={onClose}
              >
                Discard
              </Button>

              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  setShowDiscard(false);
                  saveDraft();
                }}
              >
                Save as Draft
              </Button>
            </>
          }
        >
          <Callout tone="warn">
            You have unsaved changes. Save this order
            as a draft if you want to continue editing
            it later.
          </Callout>
        </Dialog>
      )}
    </>
  );
}


// ==================================================
// Continue Processing Order Dialog
// ==================================================

function ProcessingOrderDialog({
  initialOrder,
  onClose,
  onSaved,
}: {
  initialOrder: Order;
  onClose: () => void;
  onSaved: (order: Order) => void;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [step, setStep] = useState(0);

  const steps = [
    'Order details',
    'Record output',
    'Review',
  ];

  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);

  const [kind, setKind] = useState('Planks');
  const [by, setBy] = useState('chips');
  const [grade, setGrade] = useState('A');

  const [length, setLength] = useState('2400');
  const [width, setWidth] = useState('150');
  const [thickness, setThickness] = useState('25');
  const [quantity, setQuantity] = useState('20');

  const [bulk, setBulk] = useState('');
  const [editing, setEditing] = useState<string>();

  const [removeCandidate, setRemoveCandidate] =
    useState<Output | null>(null);

  const [showComplete, setShowComplete] =
    useState(false);

  const [showDiscard, setShowDiscard] =
    useState(false);

  const input = volume(order.logIds);

  const calculated =
    kind === 'By-products'
      ? Number(bulk)
      : (
          Number(length) *
          Number(width) *
          Number(thickness) *
          Number(quantity)
        ) / 1e9;


  function requestClose() {
    if (dirty || editing) {
      setShowDiscard(true);
      return;
    }

    onClose();
  }


  // ---------- Add or Update Output ----------

  function add(e: React.FormEvent) {
    e.preventDefault();

    if (
      !Number.isFinite(calculated) ||
      calculated <= 0 ||
      (
        kind !== 'By-products' &&
        (
          ![length, width, thickness].every(
            (value) => Number(value) > 0
          ) ||
          !Number.isInteger(Number(quantity)) ||
          Number(quantity) <= 0
        )
      )
    ) {
      setError(
        'Enter valid positive dimensions, quantity or by-product volume.'
      );

      return;
    }

    const isByProduct = kind === 'By-products';

    const output: Output = {
      id: editing || String(Date.now()),

      product: isByProduct
        ? `By-product: ${by}`
        : kind,

      grade: isByProduct ? 'N/A' : grade,

      length: isByProduct ? 0 : Number(length),

      width: isByProduct ? 0 : Number(width),

      thickness: isByProduct ? 0 : Number(thickness),

      quantity: isByProduct ? 0 : Number(quantity),

      volume: calculated,
    };

    const outputs = [
      ...order.outputs.filter(
        (item) => item.id !== editing
      ),
      output,
    ];

    const total = outputs.reduce(
      (sum, item) => sum + item.volume,
      0
    );

    if (total > input + 1e-9) {
      setError(
        'Total output cannot exceed input volume.'
      );

      return;
    }

    setOrder({
      ...order,
      outputs,
      status: 'In progress',
    });

    setEditing(undefined);
    setDirty(true);
    setError('');
  }


  // ---------- Edit Output ----------

  function edit(output: Output) {
    setEditing(output.id);

    const isByProduct =
      output.product.startsWith('By-product:');

    setKind(
      isByProduct
        ? 'By-products'
        : output.product
    );

    if (isByProduct) {
      setBy(
        output.product
          .replace('By-product: ', '')
          .toLowerCase()
      );
    }

    setGrade(
      output.grade === 'N/A'
        ? 'A'
        : output.grade
    );

    setLength(String(output.length));
    setWidth(String(output.width));
    setThickness(String(output.thickness));
    setQuantity(String(output.quantity));
    setBulk(String(output.volume));

    setError('');
    setStep(1);
  }


  // ---------- Remove Output ----------

  function removeOutput() {
    if (!removeCandidate) {
      return;
    }

    const outputs = order.outputs.filter(
      (output) => output.id !== removeCandidate.id
    );

    setOrder({
      ...order,
      outputs,
      status: outputs.length
        ? 'In progress'
        : 'Not Started',
    });

    setRemoveCandidate(null);
    setEditing(undefined);
    setDirty(true);
    setError('');
  }


  // ---------- Save Progress / Complete ----------

  function persist(complete: boolean) {
    try {
      if (editing) {
        throw new Error(
          'Update or cancel the output being edited before saving.'
        );
      }

      if (complete && !order.outputs.length) {
        throw new Error(
          'Record at least one output.'
        );
      }

      const updated: Order = {
        ...order,

        status: complete
          ? 'Completed'
          : order.outputs.length
            ? 'In progress'
            : 'Not Started',
      };

      saveOrder(updated);

      setOrder(updated);
      setDirty(false);
      setError('');
      setShowComplete(false);

      onSaved(updated);
    } catch (e) {
      setError((e as Error).message);
      setShowComplete(false);
    }
  }


  function changeStep(index: number) {
    if (editing) {
      setError(
        'Update or cancel the output being edited.'
      );

      return;
    }

    setError('');

    setStep(
      Math.min(2, Math.max(0, index))
    );
  }


  return (
    <>
      <Dialog
        open
        size="lg"
        bodyTone="sections"
        eyebrow="FR-25 · PRODUCTION"
        title="Continue Processing Order"
        description={order.id}
        onClose={requestClose}
        closeLabel="Close"
        subheader={
          <Stepper
            steps={steps}
            current={step}
            label="Processing order steps"
            completedLabel="Completed"
            onStepClick={changeStep}
          />
        }
        footerStart={
          <Button
            type="button"
            variant="ghost"
            onClick={requestClose}
          >
            Close
          </Button>
        }
        footer={
          <>
            {step > 0 && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => changeStep(step - 1)}
              >
                Back
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              onClick={() => persist(false)}
            >
              Save Progress
            </Button>

            {step < 2 ? (
              <Button
                type="button"
                onClick={() => changeStep(step + 1)}
              >
                Continue
              </Button>
            ) : (
              <Button
                type="button"
                disabled={!order.outputs.length}
                onClick={() => setShowComplete(true)}
              >
                Complete Order
              </Button>
            )}
          </>
        }
      >
        <div className={`${s.root} ${s.dialogContent}`}>

          {error && (
            <Callout tone="crit">
              {error}
            </Callout>
          )}

          {dirty && (
            <Callout tone="warn">
              Unsaved changes
            </Callout>
          )}


          {/* Step 1 — Order Details */}

          {step === 0 && (
            <>
              <FormSection
                number="01"
                title="Order details"
                columns={1}
              >
                <OrderDetails order={order} />
              </FormSection>

              <FormSection
                title="Selected input logs"
                columns={1}
              >
                <InputLogsTable
                  logIds={order.logIds}
                />

                <Callout tone="info">
                  Input logs are reserved for this
                  processing order and cannot be
                  changed after finalization.
                </Callout>
              </FormSection>
            </>
          )}


          {/* Step 2 — Record Output */}

          {step === 1 && (
            <>
              <FormSection
                number="02"
                title={
                  editing
                    ? 'Edit output'
                    : 'Add output'
                }
                columns={1}
              >
                <div className={s.tabs}>
                  {[
                    'Planks',
                    'Beams',
                    'By-products',
                  ].map((item) => (
                    <Button
                      key={item}
                      type="button"
                      variant="secondary"
                      aria-pressed={kind === item}
                      className={
                        kind === item ? s.active : ''
                      }
                      onClick={() => setKind(item)}
                    >
                      {item}
                    </Button>
                  ))}
                </div>

                <form onSubmit={add}>
                  <div className={s.grid}>

                    {kind === 'By-products' ? (
                      <>
                        <SelectField
                          label="Product"
                          options={byProducts.map((item) => ({
                            value: item,
                            label: capitalize(item),
                          }))}
                          value={by}
                          onChange={(e) => {
                            setBy(e.target.value);
                          }}
                        />

                        <TextField
                          label="Volume (m³)"
                          type="number"
                          min="0.000001"
                          step="any"
                          required
                          value={bulk}
                          onChange={(e) =>
                            setBulk(e.target.value)
                          }
                        />
                      </>
                    ) : (
                      <>
                        <TextField
                          label="Product"
                          readOnly
                          value={kind}
                        />

                        <SelectField
                          label="Grade"
                          options={['A', 'B', 'C'].map((item) => ({
                            value: item,
                            label: item,
                          }))}
                          value={grade}
                          onChange={(e) => {
                            setGrade(e.target.value);
                          }}
                        />

                        {[
                          {
                            label: 'Length (mm)',
                            value: length,
                            set: setLength,
                          },
                          {
                            label: 'Width (mm)',
                            value: width,
                            set: setWidth,
                          },
                          {
                            label: 'Thickness (mm)',
                            value: thickness,
                            set: setThickness,
                          },
                          {
                            label: 'Quantity (pieces)',
                            value: quantity,
                            set: setQuantity,
                          },
                        ].map((field) => (
                          <TextField
                            key={field.label}
                            label={field.label}
                            type="number"
                            min="1"
                            step="1"
                            required
                            value={field.value}
                            onChange={(e) =>
                              field.set(e.target.value)
                            }
                          />
                        ))}
                      </>
                    )}

                    <TextField
                      label="Calculated volume (m³)"
                      readOnly
                      value={fmt(
                        Number.isFinite(calculated)
                          ? calculated
                          : 0
                      )}
                    />
                  </div>

                  <div className={s.tabs}>
                    <Button type="submit">
                      {editing
                        ? 'Update Output'
                        : 'Add Output'}
                    </Button>

                    {editing && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setEditing(undefined);
                          setError('');
                        }}
                      >
                        Cancel edit
                      </Button>
                    )}
                  </div>
                </form>
              </FormSection>

              <FormSection
                title="Recorded output"
                columns={1}
              >
                <OutputTable
                  outputs={order.outputs}
                  onEdit={edit}
                  onRemove={setRemoveCandidate}
                />

                <ProductionSummary order={order} />
              </FormSection>
            </>
          )}


          {/* Step 3 — Review */}

          {step === 2 && (
            <>
              <FormSection
                number="03"
                title="Review processing order"
                columns={1}
              >
                <OrderDetails order={order} />
              </FormSection>

              <FormSection
                title="Recorded output"
                columns={1}
              >
                <OutputTable outputs={order.outputs} />

                <ProductionSummary order={order} />
              </FormSection>

              {order.outputs.length ? (
                <Callout tone="info">
                  Completing this order will make it
                  read-only.
                </Callout>
              ) : (
                <Callout tone="warn">
                  Record at least one output before
                  completing this order.
                </Callout>
              )}
            </>
          )}
        </div>
      </Dialog>


      {/* Remove Output Confirmation */}

      {removeCandidate && (
        <Dialog
          open
          size="sm"
          title="Remove output?"
          onClose={() => setRemoveCandidate(null)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRemoveCandidate(null)}
              >
                Cancel
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={removeOutput}
              >
                Remove
              </Button>
            </>
          }
        >
          <div className={s.dialogContent}>
            <dl className={s.dialogDetails}>
              <div>
                <dt>Product</dt>
                <dd>
                  {formatProduct(
                    removeCandidate.product
                  )}
                </dd>
              </div>

              <div>
                <dt>Grade</dt>
                <dd>{removeCandidate.grade}</dd>
              </div>

              <div>
                <dt>Volume</dt>
                <dd>
                  {fmt(removeCandidate.volume)} m³
                </dd>
              </div>
            </dl>

            <Callout tone="warn">
              This output will be removed and deducted
              from the total output volume.
            </Callout>
          </div>
        </Dialog>
      )}


      {/* Complete Order Confirmation */}

      {showComplete && (
        <Dialog
          open
          size="sm"
          title="Complete processing order?"
          description={order.id}
          onClose={() => setShowComplete(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowComplete(false)}
              >
                Cancel
              </Button>

              <Button
                type="button"
                variant="primary"
                onClick={() => persist(true)}
              >
                Complete Order
              </Button>
            </>
          }
        >
          <div className={s.dialogContent}>
            <ProductionSummary order={order} />

            <Callout tone="warn">
              Once completed, this order and its
              recorded outputs cannot be edited.
            </Callout>
          </div>
        </Dialog>
      )}


      {/* Discard Changes Confirmation */}

      {showDiscard && (
        <Dialog
          open
          size="sm"
          title="Discard unsaved changes?"
          onClose={() => setShowDiscard(false)}
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowDiscard(false)}
              >
                Keep Editing
              </Button>

              <Button
                type="button"
                variant="danger"
                onClick={onClose}
              >
                Discard Changes
              </Button>
            </>
          }
        >
          <Callout tone="warn">
            Changes that have not been saved will
            be lost. Previously saved processing
            data will remain unchanged.
          </Callout>
        </Dialog>
      )}
    </>
  );
}


// ==================================================
// Completed Order Details Dialog
// ==================================================

function OrderDetailsDialog({
  order,
  onClose,
}: {
  order: Order;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      size="lg"
      eyebrow="FR-25 · PRODUCTION"
      title="Processing Order Details"
      description={order.id}
      onClose={onClose}
      closeLabel="Close"
      footer={
        <Button
          type="button"
          variant="secondary"
          onClick={onClose}
        >
          Close
        </Button>
      }
    >
      <div className={`${s.root} ${s.dialogContent}`}>
        <OrderDetails order={order} />

        <div className={s.dialogDivider} />

        <section>
          <h2>Input logs</h2>

          <InputLogsTable
            logIds={order.logIds}
          />
        </section>

        <div className={s.dialogDivider} />

        <section>
          <h2>Recorded output</h2>

          <OutputTable
            outputs={order.outputs}
          />
        </section>

        <ProductionSummary order={order} />

        <Callout tone="ok">
          This processing order has been completed
          and is read-only.
        </Callout>
      </div>
    </Dialog>
  );
}


// ==================================================
// Existing Route Compatibility
// ==================================================

export function CreateOrder() {
  const router = useRouter();

  return (
    <>
      <Dashboard />

      <NewOrderDialog
        onClose={() => router.replace(base)}
        onSaved={() => router.replace(base)}
      />
    </>
  );
}


export function RecordOutput({
  id,
}: {
  id: string;
}) {
  const router = useRouter();

  const [order, setOrder] = useState<Order>();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOrder(
        getOrders().find((item) => item.id === id)
      );

      setLoaded(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [id]);

  function close() {
    router.replace(base);
  }


  return (
    <>
      <Dashboard />

      {!loaded && (
        <Dialog
          open
          size="sm"
          title="Loading order"
          onClose={close}
        >
          Loading…
        </Dialog>
      )}

      {loaded && !order && (
        <Dialog
          open
          size="sm"
          title="Order not found"
          onClose={close}
          footer={
            <Button
              type="button"
              onClick={close}
            >
              Close
            </Button>
          }
        >
          The requested processing order could
          not be found.
        </Dialog>
      )}

      {order?.status === 'Draft' && (
        <NewOrderDialog
          initialOrder={order}
          onClose={close}
          onSaved={close}
        />
      )}

      {order?.status === 'Completed' && (
        <OrderDetailsDialog
          order={order}
          onClose={close}
        />
      )}

      {order &&
        order.status !== 'Draft' &&
        order.status !== 'Completed' && (
          <ProcessingOrderDialog
            initialOrder={order}
            onClose={close}
            onSaved={close}
          />
        )}
    </>
  );
}
