'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { api, ApiError } from '@/shared/lib/api-client';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';

import {
  createLiveProcessingApi, estimatedVolume, hasPermission, headerRequest, inputVolume, isCancellable, isEditable,
  plannedVolume, planRequest, statusLabel,
} from '../api/liveProcessingApi';
import type {
  DraftFields, LiveOrder, OrderSummary, PlanFields, PlannedOutputDto, ProcessingInputDto,
  ProcessingOrderDto, ReferenceData, SessionDto,
} from '../types/live-processing.types';
import s from './Processing.module.css';

const service = createLiveProcessingApi(api);
const BASE = '/sawmill/processing-orders';
const FILTERS = ['DRAFT', 'PLANNED', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];
const STEPS = ['Order details', 'Select logs', 'Plan outputs & review'];
const EMPTY_REFS: ReferenceData = { mills: [], operators: [], receivedLogs: [], warnings: [] };
const fmt = (value: number) => value.toFixed(3);
type Target = { kind: 'new' } | { kind: 'order'; id: string };

function errorText(error: unknown): string {
  if (error instanceof ApiError) {
    const fields = error.fieldErrors.map((field) => `${field.field}: ${field.message}`).join('; ');
    return [error.serverMessage ?? error.message, fields, error.traceId ? `Trace: ${error.traceId}` : '']
      .filter(Boolean).join(' — ');
  }
  return error instanceof Error ? error.message : 'The request failed. Please try again.';
}

function Status({ value }: { value: string }) {
  return <Badge tone={value === 'COMPLETED' ? 'ok' : value === 'CANCELLED' ? 'crit' : value === 'IN_PROGRESS' ? 'warn' : 'neutral'}>{statusLabel(value)}</Badge>;
}

function today(): string {
  const date = new Date();
  return new Date(date.valueOf() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function headerFields(header?: ProcessingOrderDto): DraftFields {
  return {
    date: header ? header.plannedDate ?? '' : today(),
    location: header?.locationId == null ? '' : String(header.locationId),
    operator: header?.operatorId == null ? '' : String(header.operatorId),
  };
}

function stepOf(header: ProcessingOrderDto): number {
  return Math.min(2, Math.max(0, header.draftStep ?? 0));
}

export function LiveProcessing({ initialTarget }: { initialTarget?: Target }) {
  const router = useRouter();
  const [target, setTarget] = useState<Target | null>(initialTarget ?? null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [session, setSession] = useState<SessionDto>();
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.all([service.session(), service.dashboard()]).then(([current, rows]) => {
      if (!active) return;
      setSession(current);
      setOrders(rows);
      setError('');
      setLoading(false);
    }).catch((err: unknown) => {
      if (!active) return;
      setMessage('');
      setError(errorText(err));
      setLoading(false);
    });
    return () => { active = false; };
  }, [revision]);

  function reload() {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  }

  function close(saved?: string) {
    setTarget(null);
    if (saved) setMessage(saved);
    reload();
    if (initialTarget) router.replace(BASE);
  }

  const statuses = [...FILTERS, ...new Set(orders.map((row) => row.header.status).filter((value) => !FILTERS.includes(value)))];
  const visible = orders.filter(({ header }) =>
    (filter === 'All' || header.status === filter) &&
    `${header.orderNo} ${header.plannedDate ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  ).sort((a, b) => (b.header.plannedDate ?? '').localeCompare(a.header.plannedDate ?? '') || b.header.id - a.header.id);

  return (
    <div className={s.root}>
      <PageBody>
        <PageHeader
          breadcrumb={[{ label: 'Production' }, { label: 'Processing Orders' }]}
          title="Processing Orders"
          description="Manage received timber through processing."
          actions={<>
            <Button variant="secondary" disabled={loading} onClick={reload}>Refresh</Button>
            <Button disabled={loading || Boolean(error) || !session || !hasPermission(session, 'CREATE')}
              onClick={() => { setMessage(''); setTarget({ kind: 'new' }); }}>New Order</Button>
          </>}
        />
        {message && !error && <div className={s.notice}><Callout tone="ok">{message}</Callout></div>}
        {error && <div className={s.notice}><Callout tone="crit">{error}</Callout></div>}
        {loading ? <p role="status">Loading processing orders…</p> : !error && <>
          <div className={s.stats}>
            {['DRAFT', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'].map((status) =>
              <div className={s.stat} key={status}>{statusLabel(status)}
                <strong>{orders.filter(({ header }) => header.status === status || (status === 'NOT_STARTED' && header.status === 'PLANNED')).length}</strong>
              </div>)}
          </div>
          <section className={s.panel}>
            <h2>Processing orders</h2>
            <div className={s.grid}>
              <TextField label="Search orders" placeholder="Order number or date" value={query} onChange={(event) => setQuery(event.target.value)} />
              <SelectField label="Status" value={filter} onChange={(event) => setFilter(event.target.value)}
                options={['All', ...statuses].map((value) => ({ value, label: value === 'All' ? 'All statuses' : statusLabel(value) }))} />
            </div>
            <DataTable caption="Processing orders" empty={<p className={s.emptyState}>No matching orders.</p>}>
              <thead><tr><th>Order ID</th><th>Date</th><th>Input logs</th><th>Status</th><th className={tableStyles.actions}>Actions</th></tr></thead>
              <tbody>
                {visible.map(({ header, inputCount, inputVolumeM3 }) => (
                  <tr key={header.id}>
                    <td className={tableStyles.mono}>{header.orderNo}</td>
                    <td>{header.plannedDate || '—'}</td>
                    <td>{inputCount} logs / {fmt(inputVolumeM3)} m³</td>
                    <td><Status value={header.status} /></td>
                    <td className={tableStyles.actions}>
                      <Button size="sm" variant="secondary" onClick={() => { setMessage(''); setTarget({ kind: 'order', id: String(header.id) }); }}>
                        {header.status === 'DRAFT' && session && hasPermission(session, 'UPDATE') ? 'Edit draft' : 'View'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p className={s.muted}>Showing {visible.length} of {orders.length} orders</p>
          </section>
        </>}
      </PageBody>
      {target && session && !loading && !error && <OrderDialog key={target.kind === 'new' ? 'new' : target.id}
        target={target} session={session} onClose={close} />}
      {target && error && initialTarget && <Button variant="secondary" onClick={() => router.replace(BASE)}>Back to processing orders</Button>}
    </div>
  );
}

function InputTable({ order, refs, disabled, onRemove }: {
  order: LiveOrder; refs: ReferenceData; disabled: boolean; onRemove?: (input: ProcessingInputDto) => void;
}) {
  return (
    <DataTable caption="Selected input logs" minWidth={480} pageSize={false} empty={<p className={s.emptyState}>No logs selected.</p>}>
      <thead><tr><th>Log ID</th><th>Volume (m³)</th><th>Allocation</th>{onRemove && <th>Actions</th>}</tr></thead>
      <tbody>
        {order.inputs.map((input) => (
          <tr key={input.id}>
            <td className={tableStyles.mono}>{refs.receivedLogs.find((log) => log.id === input.logId)?.logNo ?? `Log #${input.logId}`}</td>
            <td className={tableStyles.num}>{fmt(input.volumeM3)}</td>
            <td>{input.allocated ? 'Allocated' : 'Not reserved'}</td>
            {onRemove && <td><Button size="sm" variant="danger" disabled={disabled || input.allocated} onClick={() => onRemove(input)}>Remove</Button></td>}
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}

function PlansTable({ order, disabled, onEdit, onRemove }: {
  order: LiveOrder; disabled: boolean; onEdit?: (plan: PlannedOutputDto) => void; onRemove?: (plan: PlannedOutputDto) => void;
}) {
  const editable = Boolean(onEdit && onRemove);
  return (
    <DataTable caption="Planned outputs" minWidth={640} pageSize={false} empty={<p className={s.emptyState}>No planned outputs.</p>}>
      <thead><tr><th>Product</th><th>Grade</th><th>Dimensions (mm)</th><th>Quantity</th><th>Volume (m³)</th>{editable && <th>Actions</th>}</tr></thead>
      <tbody>{order.plans.map((plan) => (
        <tr key={plan.id}>
          <td>{plan.product}</td><td>{plan.grade ?? '—'}</td>
          <td>{plan.grade === 'N/A' || plan.lengthM == null ? '—' : `${Math.round(plan.lengthM * 1000)} × ${plan.widthMm ?? '—'} × ${plan.thicknessMm ?? '—'}`}</td>
          <td>{plan.grade === 'N/A' ? '—' : plan.quantity ?? '—'}</td>
          <td className={tableStyles.num}>{fmt(plan.volumeM3)}</td>
          {editable && <td><div className={s.tableActions}>
            <Button size="sm" variant="secondary" disabled={disabled} onClick={() => onEdit?.(plan)}>Edit</Button>
            <Button size="sm" variant="danger" disabled={disabled} onClick={() => onRemove?.(plan)}>Remove</Button>
          </div></td>}
        </tr>
      ))}</tbody>
    </DataTable>
  );
}

function Summary({ order }: { order: LiveOrder }) {
  const input = inputVolume(order.inputs);
  const planned = plannedVolume(order.plans);
  return <div className={s.summaryGrid}>
    <div className={s.summaryItem}><span>Selected input volume</span><strong>{fmt(input)} m³</strong></div>
    <div className={s.summaryItem}><span>Total planned volume</span><strong>{fmt(planned)} m³</strong></div>
    <div className={s.summaryItem}><span>Estimated recovery</span><strong>{input > 0 ? (planned / input * 100).toFixed(1) : '0.0'}%</strong></div>
    <div className={s.summaryItem}><span>Unplanned input volume</span><strong>{fmt(Math.max(0, input - planned))} m³</strong></div>
  </div>;
}

function PlanForm({ existing, disabled, onSave, onCancel, onDirty }: {
  existing?: PlannedOutputDto; disabled: boolean; onSave: (fields: PlanFields) => Promise<void>;
  onCancel: () => void; onDirty: () => void;
}) {
  const initialProduct = existing?.product ?? 'Planks';
  const isExistingBulk = /^by-product:/i.test(initialProduct);
  const [kind, setKind] = useState(isExistingBulk ? 'By-products' : initialProduct);
  const [by, setBy] = useState(isExistingBulk ? initialProduct.slice(initialProduct.indexOf(':') + 1).trim() : 'chips');
  const [fields, setFields] = useState<PlanFields>({
    product: initialProduct, grade: existing?.grade && existing.grade !== 'N/A' ? existing.grade : 'A',
    lengthMm: existing?.lengthM != null ? String(Math.round(existing.lengthM * 1000)) : '',
    widthMm: existing?.widthMm != null ? String(existing.widthMm) : '',
    thicknessMm: existing?.thicknessMm != null ? String(existing.thicknessMm) : '',
    quantity: existing?.quantity != null ? String(existing.quantity) : '',
    bulkVolumeM3: isExistingBulk ? String(existing?.volumeM3 ?? '') : '',
  });
  const [error, setError] = useState('');
  const bulk = kind === 'By-products';
  const request = { ...fields, product: bulk ? `By-product: ${by.trim()}` : kind };
  const preview = estimatedVolume(request);
  const kinds = [...new Set(['Planks', 'Beams', 'By-products', ...(isExistingBulk ? [] : [initialProduct])])];

  function change(field: keyof PlanFields, value: string) {
    onDirty();
    setFields((old) => ({ ...old, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      planRequest(request); // validate local fields; backend owns volume and total validation
      setError('');
      await onSave(request);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return <form onSubmit={(event) => void submit(event)}>
    <div className={s.tabs}>
      {kinds.map((item) => <Button key={item} variant="secondary" disabled={disabled} aria-pressed={kind === item}
        className={kind === item ? s.active : undefined} onClick={() => { onDirty(); setKind(item); }}>{item}</Button>)}
    </div>
    <div className={s.grid}>
      {bulk ? <>
        <SelectField label="By-product" disabled={disabled} value={by} onChange={(event) => { onDirty(); setBy(event.target.value); }}
          options={[...new Set(['chips', 'sawdust', 'offcuts', by])].map((item) => ({ value: item, label: item }))} />
        <TextField label="Planned bulk volume (m³)" type="number" min="0.001" max="999999999.999" step="0.001" required disabled={disabled} value={fields.bulkVolumeM3} onChange={(event) => change('bulkVolumeM3', event.target.value)} />
      </> : <>
        <TextField label="Product" value={kind} readOnly />
        <SelectField label="Grade" disabled={disabled} value={fields.grade} onChange={(event) => change('grade', event.target.value)}
          options={['A', 'B', 'C'].map((value) => ({ value, label: value }))} />
        {([
          ['lengthMm', 'Length (mm)', '1', '999999'],
          ['widthMm', 'Width (mm)', '0.01', '9999999.99'],
          ['thicknessMm', 'Thickness (mm)', '0.01', '9999999.99'],
          ['quantity', 'Quantity (pieces)', '1', '2147483647'],
        ] as const).map(([key, label, step, max]) => (
          <TextField key={key} label={label} type="number" required disabled={disabled} min={step} step={step} max={max}
            value={fields[key]} onChange={(event) => change(key, event.target.value)} />
        ))}
      </>}
      <TextField label="Estimated volume (m³)" value={preview == null ? '—' : fmt(preview)} readOnly />
    </div>
    {error && <Callout tone="crit">{error}</Callout>}
    <div className={s.tabs}>
      <Button type="submit" disabled={disabled}>{existing ? 'Update planned output' : 'Add planned output'}</Button>
      <Button variant="secondary" disabled={disabled} onClick={onCancel}>{existing ? 'Cancel edit' : 'Clear form'}</Button>
    </div>
  </form>;
}

type Removal = { kind: 'input'; row: ProcessingInputDto } | { kind: 'plan'; row: PlannedOutputDto };

function OrderDialog({ target, session, onClose }: { target: Target; session: SessionDto; onClose: (message?: string) => void }) {
  const router = useRouter();
  const [order, setOrder] = useState<LiveOrder>();
  const [knownId, setKnownId] = useState<number>();
  const [refs, setRefs] = useState<ReferenceData>(EMPTY_REFS);
  const [fields, setFields] = useState<DraftFields>(() => headerFields());
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadRevision, setLoadRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [headerDirty, setHeaderDirty] = useState(false);
  const [planDirty, setPlanDirty] = useState(false);
  const [logQuery, setLogQuery] = useState('');
  const [logFilter, setLogFilter] = useState('');
  const [editing, setEditing] = useState<PlannedOutputDto>();
  const [planRevision, setPlanRevision] = useState(0);
  const [remove, setRemove] = useState<Removal>();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const data = target.kind === 'order' ? await service.details(await service.resolveOrderId(target.id)) : undefined;
      const referenceData = await service.references(session);
      if (!active) return;
      setRefs(referenceData);
      setOrder(data);
      setKnownId(data?.header.id);
      setFields(headerFields(data?.header));
      setStep(data ? stepOf(data.header) : 0);
      setLoading(false);
      setLoadFailed(false);
    }
    void load().catch((err: unknown) => {
      if (!active) return;
      setMessage('');
      setError(errorText(err));
      setLoading(false);
      setLoadFailed(true);
    });
    return () => { active = false; };
  }, [target, session, loadRevision]);

  const canEdit = order ? isEditable(order) && hasPermission(session, 'UPDATE') : hasPermission(session, 'CREATE');
  const canCancel = Boolean(order && isCancellable(order) && hasPermission(session, 'APPROVE'));
  const canRun = hasPermission(session, 'UPDATE');
  const draft = order?.header.status === 'DRAFT';
  const blocked = busy || loading || needsRefresh || loadFailed;
  const editable = canEdit && !loadFailed && !loading;
  const logChoices = refs.receivedLogs.filter((log) => `${log.logNo} ${log.id}`.toLowerCase().includes(logFilter.toLowerCase()));

  function applySnapshot(data: LiveOrder) {
    setOrder(data);
    setKnownId(data.header.id);
    setFields(headerFields(data.header));
    setHeaderDirty(false);
  }

  function closeDialog() {
    if (lock.current) return;
    if ((headerDirty || planDirty) && !window.confirm('Discard fields that have not been saved? Saved draft data will be retained.')) return;
    onClose();
  }

  function resetPlan() {
    setEditing(undefined);
    setPlanDirty(false);
    setPlanRevision((value) => value + 1);
  }

  // All successful writes re-read the header and active children. If the write's outcome
  // is uncertain, prevent further writes until the user refreshes (or finds the created draft).
  async function mutate(action: () => Promise<number>, success: string, after?: () => void): Promise<boolean> {
    if (lock.current || blocked) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    let wrote = false;
    try {
      const id = await action();
      wrote = true;
      setKnownId(id);
      const data = await service.details(id);
      applySnapshot(data);
      setMessage(success);
      after?.();
      return true;
    } catch (err) {
      const uncertain = wrote || !(err instanceof ApiError) || err.status >= 500 || err.status === 408 || err.status === 409;
      if (uncertain) setNeedsRefresh(true);
      setError(errorText(err) + (uncertain ? ' Reload before attempting another change.' : ''));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function refresh() {
    if (lock.current || busy) return;
    if (knownId == null) { onClose(); return; } // uncertain create: inspect the dashboard, never repost blindly
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const [data, referenceData] = await Promise.all([service.details(knownId), service.references(session)]);
      setRefs(referenceData);
      applySnapshot(data);
      setStep(stepOf(data.header));
      resetPlan();
      setNeedsRefresh(false);
      setRemove(undefined);
      setCancelling(false);
      setMessage('Order reloaded.');
    } catch (err) {
      setNeedsRefresh(true);
      setError(errorText(err));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function saveHeader(nextStep: number, close = false) {
    if (blocked || !editable) return;
    setMessage('');
    if (planDirty) { setError('Save or clear the planned output form first.'); return; }
    let body;
    try { body = headerRequest(fields, nextStep, order?.header); }
    catch (err) { setError(errorText(err)); return; }
    const ok = await mutate(async () => {
      const header = order ? await service.updateDraft(order, body) : await service.createDraft(body);
      return header.id;
    }, 'Draft saved.', () => setStep(nextStep));
    if (ok && close) onClose('Draft saved successfully.');
  }

  async function addLog(id: number) {
    if (!order || !editable || blocked) return;
    if (order.inputs.some((input) => input.logId === id)) {
      setMessage('');
      setError('This log is already selected in the draft.');
      return;
    }
    await mutate(async () => { await service.addInput(order, id); return order.header.id; },
      'Log selected. Stock has not been reserved.', () => setLogQuery(''));
  }

  async function findAndAdd(event: FormEvent) {
    event.preventDefault();
    if (!order || blocked || !editable || lock.current) return;
    // Resolve before a write, so a failed lookup does not create an uncertain mutation.
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    let id: number;
    try { id = await service.resolveLog(logQuery); }
    catch (err) { setError(errorText(err)); return; }
    finally { lock.current = false; setBusy(false); }
    await addLog(id);
  }

  async function savePlan(values: PlanFields) {
    if (!order || blocked || !editable) return;
    await mutate(async () => { await service.savePlan(order, values, editing); return order.header.id; },
      'Planned output saved.', resetPlan);
  }

  async function confirmRemove() {
    if (!order || !remove || blocked || !editable) return;
    // Keep failed removals visible in the main dialog with the backend error.
    const selection = remove;
    setRemove(undefined);
    await mutate(async () => {
      if (selection.kind === 'input') await service.voidInput(order, selection.row);
      else await service.voidPlan(order, selection.row);
      return order.header.id;
    }, 'Selection removed.', resetPlan);
  }

  async function cancelOrder() {
    if (!order || blocked || !canCancel) return;
    setCancelling(false);
    const what = draft ? 'Draft' : 'Order';
    const ok = await mutate(async () => { await service.cancelOrder(order, reason); return order.header.id; }, `${what} cancelled.`);
    if (ok) onClose(`${what} cancelled successfully.`);
  }

  // Release, start and complete keep the dialog open, which then shows the next step.
  async function advance(action: (current: LiveOrder) => Promise<unknown>, success: string) {
    if (!order || blocked) return;
    if (headerDirty || planDirty) { setError('Save or clear your unsaved fields first.'); return; }
    await mutate(async () => { await action(order); return order.header.id; }, success, resetPlan);
  }

  const millOptions = refs.mills.map((item) => ({ value: String(item.id), label: `${item.code} — ${item.name}` }));
  const operatorOptions = refs.operators.map((item) => ({ value: String(item.id), label: item.fullName || `User #${item.id}` }));
  if (fields.location && !millOptions.some((item) => item.value === fields.location)) {
    millOptions.push({ value: fields.location, label: `Mill #${fields.location} (existing assignment)` });
  }
  if (fields.operator && !operatorOptions.some((item) => item.value === fields.operator)) {
    operatorOptions.push({ value: fields.operator, label: `User #${fields.operator} (existing assignment)` });
  }

  return <>
    <Dialog open size="lg" bodyTone="sections" title={loading ? 'Loading processing order' : order ? (editable ? 'Edit Processing Draft' : 'Processing Order Details') : 'New Processing Order'}
      description={order?.header.orderNo ?? (target.kind === 'new' ? 'The server assigns the order number when saved.' : undefined)}
      onClose={closeDialog} dismissible={!busy}
      subheader={editable ? <Stepper steps={STEPS} current={step} label="Draft setup" completedLabel="Saved" onStepClick={!blocked ? (index) => void saveHeader(index) : undefined} /> : undefined}
      footerStart={<Button variant="ghost" disabled={busy} onClick={closeDialog}>Close</Button>}
      footer={<>
        {loadFailed ? <Button onClick={() => { setLoading(true); setLoadFailed(false); setError(''); setLoadRevision((value) => value + 1); }}>Retry loading</Button>
          : needsRefresh ? <Button disabled={busy} onClick={() => void refresh()}>{knownId == null ? 'Return to orders' : 'Reload order'}</Button>
          : editable && <>
            {step > 0 && <Button variant="secondary" disabled={blocked || planDirty} onClick={() => void saveHeader(step - 1)}>Back</Button>}
            <Button variant="secondary" disabled={blocked || planDirty} onClick={() => void saveHeader(step, true)}>Save &amp; Close</Button>
            {step < 2 ? <Button disabled={blocked} loading={busy} onClick={() => void saveHeader(step + 1)}>Continue</Button>
              : <Button disabled={blocked || planDirty || !order?.inputs.length || !hasPermission(session, 'APPROVE')} loading={busy}
                onClick={() => void advance(service.release, 'Order released. The selected logs are now reserved.')}>Release Order</Button>}
          </>}
      </>}
    >
      <div className={s.dialogContent}>
        {loading && <p role="status">Loading order…</p>}
        {error && <Callout tone="crit">{error}</Callout>}
        {message && !error && <Callout tone="ok">{message}</Callout>}
        {needsRefresh && <Callout tone="warn">Changes are paused until the order is reloaded. A request may already have been saved.</Callout>}
        {!loading && !loadFailed && <>
          {editable && refs.warnings.map((warning) => <Callout key={warning} tone="warn">{warning}</Callout>)}
          {editable && step === 0 && <>
            <FormSection title="Order details">
              <TextField label="Planned date" type="date" disabled={blocked} value={fields.date} onChange={(event) => { setHeaderDirty(true); setFields({ ...fields, date: event.target.value }); }} />
              <SelectField label="Mill location" placeholder="Select a mill" options={millOptions} value={fields.location} disabled={blocked}
                onChange={(event) => { setHeaderDirty(true); setFields({ ...fields, location: event.target.value }); }} />
              <SelectField label="Operator" placeholder="Select an operator" options={operatorOptions} value={fields.operator} disabled={blocked}
                onChange={(event) => { setHeaderDirty(true); setFields({ ...fields, operator: event.target.value }); }} />
            </FormSection>
            <Callout tone="info">You may save an incomplete draft. A date, active mill and operator will be required before release.</Callout>
            {order && <Status value={order.header.status} />}
          </>}
          {editable && step === 1 && order && <>
            <FormSection title="Received logs" columns={1}>
              <Callout tone="info">Only received, in-stock logs can be selected. Draft selections do not reserve or consume stock.</Callout>
              <form onSubmit={(event) => void findAndAdd(event)} className={s.search}>
                <input aria-label="Log ID" placeholder="Enter log number or numeric ID" value={logQuery} disabled={blocked} onChange={(event) => setLogQuery(event.target.value)} />
                <Button type="submit" disabled={blocked || !logQuery.trim()}>Check &amp; Add</Button>
              </form>
              <TextField label="Filter received logs" value={logFilter} disabled={blocked} onChange={(event) => setLogFilter(event.target.value)} />
              <DataTable caption="Received log candidates" minWidth={480} empty={<p className={s.emptyState}>No matching received log tags. Only logs with received status and available stock can be added.</p>}>
                <thead><tr><th>Log ID</th><th>Registered volume</th><th>Action</th></tr></thead>
                <tbody>{logChoices.map((log) => <tr key={log.id}>
                  <td className={tableStyles.mono}>{log.logNo}</td>
                  <td>{log.volumeM3 == null ? '—' : `${fmt(log.volumeM3)} m³`}</td>
                  <td><Button variant="secondary" size="sm" disabled={blocked || order.inputs.some((input) => input.logId === log.id)} onClick={() => void addLog(log.id)}>
                    {order.inputs.some((input) => input.logId === log.id) ? 'Selected' : 'Check & Add'}
                  </Button></td>
                </tr>)}</tbody>
              </DataTable>
            </FormSection>
            <FormSection title="Selected input logs" columns={1}>
              <InputTable order={order} refs={refs} disabled={blocked} onRemove={(row) => setRemove({ kind: 'input', row })} />
              <strong>Total selected: {fmt(inputVolume(order.inputs))} m³</strong>
            </FormSection>
          </>}
          {editable && step === 2 && order && <>
            <FormSection title="Review order details" columns={1}>
              <dl className={s.dialogDetails}>
                <div><dt>Order number</dt><dd>{order.header.orderNo}</dd></div>
                <div><dt>Planned date</dt><dd>{order.header.plannedDate || 'Not specified'}</dd></div>
                <div><dt>Mill</dt><dd>{millOptions.find((item) => item.value === fields.location)?.label ?? 'Not specified'}</dd></div>
                <div><dt>Operator</dt><dd>{operatorOptions.find((item) => item.value === fields.operator)?.label ?? 'Not specified'}</dd></div>
              </dl>
              <InputTable order={order} refs={refs} disabled />
            </FormSection>
            <FormSection title={editing ? 'Edit planned output' : 'Add planned output'} columns={1}>
              <PlanForm key={planRevision} existing={editing} disabled={blocked || !order.inputs.length} onDirty={() => { setPlanDirty(true); setMessage(''); }}
                onSave={savePlan} onCancel={resetPlan} />
              {!order.inputs.length && <Callout tone="warn">Select at least one received log before adding a planned output.</Callout>}
            </FormSection>
            <FormSection title="Planned outputs" columns={1}>
              <PlansTable order={order} disabled={blocked || planDirty || Boolean(editing)} onEdit={(plan) => { setEditing(plan); setPlanRevision((value) => value + 1); }} onRemove={(row) => setRemove({ kind: 'plan', row })} />
              <Summary order={order} />
              <Callout tone="info">These are estimates, not produced stock. Releasing reserves the selected logs; actual output is recorded after the order starts.</Callout>
            </FormSection>
          </>}
          {!editable && order && <>
            <FormSection title="Order details" columns={1}>
              <dl className={s.dialogDetails}>
                <div><dt>Order number</dt><dd>{order.header.orderNo}</dd></div>
                <div><dt>Status</dt><dd><Status value={order.header.status} /></dd></div>
                <div><dt>Planned date</dt><dd>{order.header.plannedDate || 'Not specified'}</dd></div>
                <div><dt>Mill</dt><dd>{millOptions.find((item) => item.value === fields.location)?.label ?? 'Not specified'}</dd></div>
                <div><dt>Operator</dt><dd>{operatorOptions.find((item) => item.value === fields.operator)?.label ?? 'Not specified'}</dd></div>
                {order.header.cancelReason && <div><dt>Cancellation reason</dt><dd>{order.header.cancelReason}</dd></div>}
              </dl>
            </FormSection>
            <FormSection title="Selected input logs" columns={1}><InputTable order={order} refs={refs} disabled /></FormSection>
            <FormSection title="Planned outputs" columns={1}><PlansTable order={order} disabled /><Summary order={order} /></FormSection>
            {order.header.status === 'NOT_STARTED' && <>
              <Callout tone="info">The logs are reserved. Starting issues them to the mill.</Callout>
              <Button disabled={blocked || !canRun} onClick={() => void advance(service.start, 'Processing started.')}>Start processing</Button>
            </>}
            {order.header.status === 'IN_PROGRESS' && <>
              <Callout tone="info">Save the actual output before completing the order.</Callout>
              <div className={s.tabs}>
                <Button variant="secondary" onClick={() => router.push(`/sawmill/production-output?order=${order.header.id}`)}>Record actual output</Button>
                <Button disabled={blocked || !canRun} onClick={() => void advance(service.complete, 'Order completed.')}>Complete order</Button>
              </div>
            </>}
          </>}
          {!order && !editable && <Callout tone="warn">You do not have permission to create processing orders.</Callout>}
          {canCancel && <div className={s.tabs}><Button variant="danger" disabled={blocked || planDirty || headerDirty} onClick={() => { setReason(''); setCancelling(true); }}>{draft ? 'Cancel draft' : 'Cancel order'}</Button></div>}
        </>}
      </div>
    </Dialog>
    {remove && <Dialog open size="sm" title={remove.kind === 'input' ? 'Remove selected log?' : 'Remove planned output?'} onClose={() => setRemove(undefined)}
      footer={<><Button variant="secondary" onClick={() => setRemove(undefined)}>Keep</Button><Button variant="danger" onClick={() => void confirmRemove()}>Remove</Button></>}>
      <Callout tone="warn">The row will be voided for audit history, not deleted. The backend checks that planned volume still fits the selected input.</Callout>
    </Dialog>}
    {cancelling && <Dialog open size="sm" title={draft ? 'Cancel processing draft?' : 'Cancel processing order?'} description={order?.header.orderNo} onClose={() => setCancelling(false)}
      footer={<><Button variant="secondary" onClick={() => setCancelling(false)}>{draft ? 'Keep draft' : 'Keep order'}</Button><Button variant="danger" disabled={!reason.trim()} onClick={() => void cancelOrder()}>Confirm cancellation</Button></>}>
      <div className={s.dialogContent}><Callout tone="warn">{draft ? 'The draft' : 'The order'}, selected logs and plans remain in the audit history.{draft ? '' : ' Reserved logs go back to stock.'} Cancellation cannot be undone.</Callout>
        <TextField label="Cancellation reason" required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
      </div>
    </Dialog>}
  </>;
}
