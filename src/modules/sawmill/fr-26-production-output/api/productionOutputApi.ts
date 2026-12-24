/**
 * FR-26 · Production output – backend calls. Orders and their logs come from FR-25 (processing
 * orders) and FR-24 (received log volumes), so the input volume is never typed in by hand.
 * A saved output is not changed silently (BR-09): it is re-opened with a reason, kept in its history.
 *
 * Endpoints (backend FR-26), under /sawmill/production-output/orders:
 *   GET /   GET /{id}   PUT /{id} (draft)   POST /{id}/post (save: adds the timber to stock)   POST /{id}/reopen { reason }
 */
import { getOrders, logs, volume } from '@/modules/sawmill/fr-25-processing-orders';
import { getMachines } from '@/modules/sawmill/fr-27-machine-usage';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { readMock, writeMock } from '@/shared/lib/mock-store';

import { hasErrors, validateOutput } from '../schemas/validateOutput';
import type { OutputEvent, OutputOrder, ProductionOutput, WastageKey } from '../types';

const MOCK_KEY = 'sawmill.fr26.production-output.v2';

export const MACHINES = [
  { id: 'M-01', name: 'Band Saw 1' },
  { id: 'M-02', name: 'Band Saw 2' },
  { id: 'M-03', name: 'Circular Saw' },
];

const ORDERS = '/sawmill/production-output/orders';
const PROCESSING = '/sawmill/processing-orders';

const WASTE_TYPES: Record<WastageKey, string> = {
  sawdust: 'SAWDUST',
  slabsEdgings: 'SLABS_EDGINGS',
  trimmings: 'TRIMMINGS',
  defects: 'DEFECTS',
};

type OrderDto = {
  orderId: number;
  orderNo: string;
  date: string | null;
  location: string | null;
  operator: string | null;
  status: string;
  logCodes: string[];
  species: string | null;
  inputVolumeM3: number;
  machineId: number | null;
};

type SheetDto = {
  orderId: number;
  machineId: number | null;
  lines: { species: string | null; grade: string | null; size: string | null; pieces: number; volumeM3: number }[];
  wastage: { type: string; volumeM3: number; byProduct: boolean }[];
  status: 'DRAFT' | 'SAVED';
  history: OutputEvent[];
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** FR-25 orders that have logs (not drafts), newest first. */
export async function listOutputOrders(): Promise<OutputOrder[]> {
  if (!USE_MOCK_API) {
    return (await api.get<OrderDto[]>(ORDERS)).map((o) => ({
      orderId: String(o.orderId),
      orderNo: o.orderNo,
      date: o.date ?? '',
      location: o.location ?? '-',
      operator: o.operator ?? '-',
      status: o.status,
      logIds: o.logCodes,
      species: o.species ?? '',
      inputVolumeM3: Number(o.inputVolumeM3),
    }));
  }
  return getOrders()
    .filter((o) => o.status !== 'Draft' && o.logIds.length > 0)
    .map((o) => ({
      orderId: o.id,
      orderNo: o.id,
      date: o.date,
      location: o.location,
      operator: o.operator,
      status: o.status,
      logIds: o.logIds,
      species: [...new Set(o.logIds.map((id) => logs[id]?.species).filter(Boolean))].join(', '),
      inputVolumeM3: round3(volume(o.logIds)),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.orderId.localeCompare(a.orderId));
}

type Store = Record<string, ProductionOutput>;
const read = () => readMock<Store>(MOCK_KEY, () => ({}));
const write = (store: Store) => writeMock(MOCK_KEY, store);

function blank(order: OutputOrder): ProductionOutput {
  return {
    orderId: order.orderId,
    inputLog: {
      logIds: order.logIds,
      species: order.species,
      inputVolumeM3: order.inputVolumeM3,
      // TODO: read the configured method (BR-13) and bark basis (BR-15) from settings (FR-58).
      method: 'smalian',
      barkBasis: 'under-bark',
    },
    machineId: MACHINES[0].id,
    lines: [],
    wastage: {
      sawdust: { volumeM3: 0, isByProduct: false },
      slabsEdgings: { volumeM3: 0, isByProduct: true },
      trimmings: { volumeM3: 0, isByProduct: false },
      defects: { volumeM3: 0, isByProduct: false },
    },
    status: 'draft',
    history: [],
  };
}

/** Machines a saw line can be recorded against (FR-27). */
export async function listMachines(): Promise<{ id: string; name: string }[]> {
  if (USE_MOCK_API) return MACHINES;
  return getMachines();
}

function fromSheet(order: OutputOrder, sheet: SheetDto): ProductionOutput {
  const output = blank(order);
  for (const [key, type] of Object.entries(WASTE_TYPES) as [WastageKey, string][]) {
    const found = sheet.wastage.find((w) => w.type === type);
    if (found) output.wastage[key] = { volumeM3: Number(found.volumeM3), isByProduct: found.byProduct };
  }
  return {
    ...output,
    machineId: sheet.machineId === null ? '' : String(sheet.machineId),
    lines: sheet.lines.map((l) => ({
      id: crypto.randomUUID(),
      species: l.species ?? '',
      grade: l.grade ?? 'A',
      size: l.size ?? '',
      pieces: l.pieces,
      volumeM3: Number(l.volumeM3),
    })),
    status: sheet.status === 'SAVED' ? 'saved' : 'draft',
    history: sheet.history,
  };
}

const toInput = (o: ProductionOutput) => ({
  machineId: o.machineId ? Number(o.machineId) : null,
  lines: o.lines.map((l) => ({
    species: l.species,
    grade: l.grade,
    size: l.size,
    pieces: l.pieces,
    volumeM3: l.volumeM3,
  })),
  wastage: (Object.entries(WASTE_TYPES) as [WastageKey, string][]).map(([key, type]) => ({
    type,
    volumeM3: o.wastage[key].volumeM3,
    byProduct: o.wastage[key].isByProduct,
  })),
});

/** The order that produced this sheet, as the page needs it to rebuild the input side. */
const orderOf = (o: ProductionOutput): OutputOrder => ({
  orderId: o.orderId,
  orderNo: o.orderId,
  date: '',
  location: '',
  operator: '',
  status: '',
  logIds: o.inputLog.logIds,
  species: o.inputLog.species,
  inputVolumeM3: o.inputLog.inputVolumeM3,
});

export async function getProductionOutput(order: OutputOrder): Promise<ProductionOutput> {
  if (!USE_MOCK_API) return fromSheet(order, await api.get<SheetDto>(`${ORDERS}/${order.orderId}`));
  return read()[order.orderId] ?? blank(order);
}

/** Releases (if needed) and starts an FR-25 order, so its logs are issued to the saw. */
export async function startOrder(order: OutputOrder): Promise<void> {
  const current = await api.get<{ status: string; version: number }>(`${PROCESSING}/${order.orderId}`);
  let version = current.version;
  if (current.status === 'DRAFT') {
    version = (await api.post<{ version: number }>(`${PROCESSING}/${order.orderId}/release`, { version })).version;
  }
  await api.post(`${PROCESSING}/${order.orderId}/start`, { version });
}

export async function saveDraft(o: ProductionOutput): Promise<ProductionOutput> {
  if (!USE_MOCK_API) {
    return fromSheet(orderOf(o), await api.put<SheetDto>(`${ORDERS}/${o.orderId}`, toInput(o)));
  }
  const draft: ProductionOutput = { ...o, status: 'draft' };
  write({ ...read(), [draft.orderId]: draft });
  return draft;
}

export async function saveOutput(o: ProductionOutput, by: string): Promise<ProductionOutput> {
  if (hasErrors(validateOutput(o))) throw new Error('INVALID');
  if (!USE_MOCK_API) {
    return fromSheet(orderOf(o), await api.post<SheetDto>(`${ORDERS}/${o.orderId}/post`, toInput(o)));
  }
  const saved: ProductionOutput = {
    ...o,
    status: 'saved',
    history: [...o.history, { action: 'SAVED', by, at: new Date().toISOString(), note: '' }],
  };
  write({ ...read(), [saved.orderId]: saved });
  return saved;
}

/** Opens a saved output again for a correction; the reason stays in its history (BR-09). */
export async function reopenOutput(o: ProductionOutput, reason: string, by: string): Promise<ProductionOutput> {
  if (reason.trim().length < 10) throw new Error('REASON');
  if (!USE_MOCK_API) {
    return fromSheet(orderOf(o), await api.post<SheetDto>(`${ORDERS}/${o.orderId}/reopen`, { reason: reason.trim() }));
  }
  const reopened: ProductionOutput = {
    ...o,
    status: 'draft',
    history: [...o.history, { action: 'REOPENED', by, at: new Date().toISOString(), note: reason.trim() }],
  };
  write({ ...read(), [reopened.orderId]: reopened });
  return reopened;
}
