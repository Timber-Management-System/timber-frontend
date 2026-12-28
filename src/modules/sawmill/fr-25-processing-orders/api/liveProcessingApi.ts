import type { api } from '@/shared/lib/api-client';
import type {
  AvailableLogDto, DraftFields, DraftHeader, LiveOrder, MillDto, OperatorDto,
  OrderSummary, PlanFields, PlannedOutputDto, PlanRequest, ProcessingInputDto,
  ProcessingOrderDto, ReferenceData, SessionDto, TimberLogDto, TimberLogWireDto,
} from '../types/live-processing.types';

const ORDERS = '/sawmill/processing-orders';
const LOGS = '/felling/logs';
const MILLS = '/inventory/stock-by-location/locations';
type Client = Pick<typeof api, 'get' | 'list' | 'post' | 'put'>;

export function statusLabel(status: string): string {
  switch (status) {
    case 'DRAFT': return 'Draft';
    case 'PLANNED': return 'Planned';
    case 'NOT_STARTED': return 'Not Started';
    case 'IN_PROGRESS': return 'In Progress';
    case 'COMPLETED': return 'Completed';
    case 'CANCELLED': return 'Cancelled';
    default: return status;
  }
}

export function isEditable(order: LiveOrder): boolean {
  return order.header.status === 'DRAFT' && !order.inputs.some((input) => input.allocated);
}

export function isCancellable(order: LiveOrder): boolean {
  return isEditable(order) || order.header.status === 'NOT_STARTED';
}

export function hasPermission(session: SessionDto, action: string): boolean {
  return session.permissions.includes(`PRODUCTION:${action}`);
}

export function positiveId(value: string | number): number {
  const raw = String(value).trim();
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id <= 0) {
    throw new Error('Select a valid numeric database ID.');
  }
  return id;
}

/** Keep the tag's human-readable code separate from the numeric database ID.
 * FR-17 status is ACTIVE/VOIDED, while stage carries the actual lifecycle state.
 */
export function normalizeTimberLog(row: TimberLogWireDto): TimberLogDto {
  const logNo = row.logId?.trim() || row.logNo?.trim();
  if (!logNo) throw new Error('Log tag is missing its log number.');
  const status = row.status === 'VOIDED' ? 'VOIDED' : row.stage?.trim() || row.status;
  return {
    id: positiveId(row.id),
    logNo,
    status,
    speciesId: row.speciesId,
    volumeM3: row.volumeM3,
  };
}

export function inputVolume(inputs: ProcessingInputDto[]): number {
  return inputs.filter((input) => !input.voided).reduce((total, input) => total + input.volumeM3, 0);
}

export function plannedVolume(plans: PlannedOutputDto[]): number {
  return plans.filter((plan) => !plan.voided).reduce((total, plan) => total + plan.volumeM3, 0);
}

/** PUT is partial: blank values can be omitted for new drafts, but cannot clear saved fields. */
export function headerRequest(fields: DraftFields, draftStep: number, previous?: ProcessingOrderDto): DraftHeader {
  if (!Number.isInteger(draftStep) || draftStep < 0 || draftStep > 2) throw new Error('Invalid draft step.');
  if ((!fields.date && previous?.plannedDate) || (!fields.location && previous?.locationId) ||
      (!fields.operator && previous?.operatorId)) {
    throw new Error('Saved header fields cannot be cleared. Select a replacement value.');
  }
  if (fields.date && !/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) throw new Error('Enter a valid planned date.');
  return {
    ...(fields.date ? { plannedDate: fields.date } : {}),
    ...(fields.location ? { locationId: positiveId(fields.location) } : {}),
    ...(fields.operator ? { operatorId: positiveId(fields.operator) } : {}),
    draftStep,
  };
}

function positiveDecimal(value: string, max: number, decimals: number, label: string): number {
  const raw = value.trim();
  const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`);
  const number = Number(raw);
  if (!pattern.test(raw) || !Number.isFinite(number) || number <= 0 || number > max) {
    throw new Error(`Enter a valid positive ${label} (maximum ${max}, up to ${decimals} decimal places).`);
  }
  return number;
}

export function planRequest(fields: PlanFields): PlanRequest {
  const product = fields.product.trim();
  if (!product || product.length > 255) throw new Error('Enter a product name (maximum 255 characters).');
  if (/^by-product:/i.test(product)) {
    if (!product.slice(product.indexOf(':') + 1).trim()) throw new Error('Enter a by-product name.');
    return {
      product,
      grade: 'N/A',
      volumeM3: positiveDecimal(fields.bulkVolumeM3, 999999999.999, 3, 'bulk volume'),
    };
  }
  if (!['A', 'B', 'C'].includes(fields.grade)) throw new Error('Select grade A, B or C.');
  return {
    product,
    grade: fields.grade,
    // Original screen uses millimetres. Backend lengthM is metres.
    lengthM: positiveDecimal(fields.lengthMm, 999999, 0, 'length in mm') / 1000,
    widthMm: positiveDecimal(fields.widthMm, 9999999.99, 2, 'width in mm'),
    thicknessMm: positiveDecimal(fields.thicknessMm, 9999999.99, 2, 'thickness in mm'),
    quantity: positiveDecimal(fields.quantity, 2147483647, 0, 'quantity'),
    // Rectangular volume is always calculated by Spring Boot.
  };
}

export function estimatedVolume(fields: PlanFields): number | undefined {
  try {
    const plan = planRequest(fields);
    if (plan.volumeM3 !== undefined) return plan.volumeM3;
    return (plan.lengthM ?? 0) * (plan.widthMm ?? 0) * (plan.thicknessMm ?? 0) * (plan.quantity ?? 0) / 1e6;
  } catch {
    return undefined;
  }
}

export function createLiveProcessingApi(client: Client) {
  const path = (id: number) => `${ORDERS}/${positiveId(id)}`;
  const activeInputs = async (id: number) =>
    (await client.list<ProcessingInputDto>(`${path(id)}/inputs`)).filter((row) => !row.voided);
  const activePlans = async (id: number) =>
    (await client.list<PlannedOutputDto>(`${path(id)}/planned-outputs`)).filter((row) => !row.voided);

  async function session(): Promise<SessionDto> {
    return client.get<SessionDto>('/auth/me');
  }

  async function dashboard(): Promise<OrderSummary[]> {
    const headers = await client.list<ProcessingOrderDto>(ORDERS);
    const result: OrderSummary[] = [];
    // The paged header response does not contain input totals. Limit concurrent reads.
    for (let index = 0; index < headers.length; index += 6) {
      result.push(...await Promise.all(headers.slice(index, index + 6).map(async (header) => {
        const inputs = await activeInputs(header.id);
        return { header, inputCount: inputs.length, inputVolumeM3: inputVolume(inputs) };
      })));
    }
    return result;
  }

  async function resolveOrderId(value: string): Promise<number> {
    if (/^\d+$/.test(value)) return positiveId(value);
    const rows = await client.list<ProcessingOrderDto>(ORDERS, { orderNo: value });
    const match = rows.find((row) => row.orderNo === value);
    if (!match) throw new Error('Processing order not found.');
    return match.id;
  }

  async function details(id: number): Promise<LiveOrder> {
    const [header, inputs, plans] = await Promise.all([
      client.get<ProcessingOrderDto>(path(id)), activeInputs(id), activePlans(id),
    ]);
    return { header, inputs, plans };
  }

  async function references(current: SessionDto): Promise<ReferenceData> {
    const warnings: string[] = [];
    const optional = async <T>(work: Promise<T[]>, warning: string): Promise<T[]> => {
      try { return await work; }
      catch {
        warnings.push(warning);
        return [];
      }
    };
    const [mills, users, receivedLogs] = await Promise.all([
      optional(client.list<MillDto>(MILLS), 'Mill locations could not be loaded. Existing assignments are retained.'),
      optional(client.list<OperatorDto>('/users'), 'Operator directory unavailable. Only your signed-in account and existing assignment can be selected.'),
      optional(client.list<TimberLogWireDto>(LOGS, { status: 'RECEIVED' }).then((rows) => rows.map(normalizeTimberLog)), 'Received-log list unavailable. Try a known numeric log ID; the processing API still validates eligibility.'),
    ]);
    const operators = new Map<number, OperatorDto>();
    // Do not invent operator IDs. The backend has not yet implemented role eligibility checks.
    if (Number.isSafeInteger(current.id) && current.id > 0) operators.set(current.id, current);
    for (const user of users) {
      // Portal customers are outside users; they never operate the mill.
      if (user.status === 'ACTIVE' && user.role !== 'CUSTOMER' && Number.isSafeInteger(user.id) && user.id > 0) {
        operators.set(user.id, user);
      }
    }
    return {
      mills: mills.filter((mill) => mill.active && mill.type === 'MILL'),
      operators: [...operators.values()],
      receivedLogs: receivedLogs.filter((log) => log.status === 'RECEIVED'),
      warnings,
    };
  }

  async function resolveLog(value: string): Promise<number> {
    const input = value.trim();
    if (!input) throw new Error('Enter a Log ID.');
    if (/^\d+$/.test(input)) return positiveId(input);
    // FR-17 searches log numbers through q, not the old logNo filter.
    const rows = (await client.list<TimberLogWireDto>(LOGS, { q: input })).map(normalizeTimberLog);
    const match = rows.find((row) => row.logNo.toUpperCase() === input.toUpperCase());
    if (!match) throw new Error(`Log ${input} was not found.`);
    return match.id;
  }

  async function createDraft(header: DraftHeader): Promise<ProcessingOrderDto> {
    return client.post<ProcessingOrderDto>(ORDERS, header);
  }

  async function updateDraft(order: LiveOrder, header: DraftHeader): Promise<ProcessingOrderDto> {
    requireDraft(order);
    return client.put<ProcessingOrderDto>(path(order.header.id), { ...header, version: order.header.version });
  }

  function requireDraft(order: LiveOrder) {
    if (!isEditable(order)) throw new Error('Only non-allocated drafts can be edited.');
  }

  async function checkLog(logId: number): Promise<AvailableLogDto> {
    return client.get<AvailableLogDto>(`${ORDERS}/available-logs/${positiveId(logId)}`);
  }

  async function addInput(order: LiveOrder, logId: number): Promise<ProcessingInputDto> {
    requireDraft(order);
    if (order.inputs.some((row) => row.logId === logId)) throw new Error('This log is already selected.');
    // This is advisory only. POST repeats the availability check on the backend.
    await checkLog(logId);
    return client.post<ProcessingInputDto>(`${path(order.header.id)}/inputs`, { logId });
  }

  async function voidInput(order: LiveOrder, input: ProcessingInputDto): Promise<ProcessingInputDto> {
    requireDraft(order);
    if (input.orderId !== order.header.id || input.voided || input.allocated) throw new Error('The input cannot be removed.');
    return client.post<ProcessingInputDto>(`${path(order.header.id)}/inputs/${input.id}/void`, { version: input.version });
  }

  async function savePlan(order: LiveOrder, fields: PlanFields, existing?: PlannedOutputDto): Promise<PlannedOutputDto> {
    requireDraft(order);
    const body = planRequest(fields);
    const outputs = `${path(order.header.id)}/planned-outputs`;
    if (existing) {
      if (existing.orderId !== order.header.id || existing.voided) throw new Error('The plan cannot be edited.');
      return client.put<PlannedOutputDto>(`${outputs}/${existing.id}`, { ...body, version: existing.version });
    }
    return client.post<PlannedOutputDto>(outputs, body);
  }

  async function voidPlan(order: LiveOrder, plan: PlannedOutputDto): Promise<PlannedOutputDto> {
    requireDraft(order);
    if (plan.orderId !== order.header.id || plan.voided) throw new Error('The plan cannot be removed.');
    return client.post<PlannedOutputDto>(`${path(order.header.id)}/planned-outputs/${plan.id}/void`, { version: plan.version });
  }

  /** Drafts, and released orders that have not started (their reserved logs are freed). */
  async function cancelOrder(order: LiveOrder, reason: string): Promise<ProcessingOrderDto> {
    if (!isCancellable(order)) throw new Error('Only drafts and orders that have not started can be cancelled.');
    const trimmed = reason.trim();
    if (!trimmed || trimmed.length > 1000) throw new Error('Enter a cancellation reason (1–1000 characters).');
    return client.post<ProcessingOrderDto>(`${path(order.header.id)}/cancel`, { version: order.header.version, reason: trimmed });
  }

  function step(order: LiveOrder, action: 'release' | 'start' | 'complete', from: string): Promise<ProcessingOrderDto> {
    if (order.header.status !== from) throw new Error(`This order cannot be ${action === 'start' ? 'started' : `${action}d`} now. Reload it.`);
    return client.post<ProcessingOrderDto>(`${path(order.header.id)}/${action}`, { version: order.header.version });
  }

  /** Reserves the selected logs in stock. */
  const release = async (order: LiveOrder) => step(order, 'release', 'DRAFT');
  /** Issues the reserved logs to the mill. */
  const start = async (order: LiveOrder) => step(order, 'start', 'NOT_STARTED');
  /** Needs a saved production output (FR-26). */
  const complete = async (order: LiveOrder) => step(order, 'complete', 'IN_PROGRESS');

  return {
    session, dashboard, resolveOrderId, details, references, resolveLog, createDraft, updateDraft,
    checkLog, addInput, voidInput, savePlan, voidPlan, cancelOrder, release, start, complete,
  };
}
