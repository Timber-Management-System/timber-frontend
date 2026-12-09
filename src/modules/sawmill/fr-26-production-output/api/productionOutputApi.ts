/**
 * FR-26 · Production output – backend calls. Orders and their logs come from FR-25 (processing
 * orders) and FR-24 (received log volumes), so the input volume is never typed in by hand.
 * A saved output is not changed silently (BR-09): it is re-opened with a reason, kept in its history.
 *
 * PROPOSED endpoints (not in docs/api yet – confirm with the backend team):
 *   GET /sawmill/production-output/{orderId}   PUT  /sawmill/production-output/{orderId}  (draft)
 *   POST /sawmill/production-output/{orderId}/save   POST /sawmill/production-output/{orderId}/reopen { reason }
 */
import { getOrders, logs, volume } from '@/modules/sawmill/fr-25-processing-orders';
import { readMock, writeMock } from '@/shared/lib/mock-store';

import { hasErrors, validateOutput } from '../schemas/validateOutput';
import type { OutputOrder, ProductionOutput } from '../types';

const MOCK_KEY = 'sawmill.fr26.production-output.v2';

export const MACHINES = [
  { id: 'M-01', name: 'Band Saw 1' },
  { id: 'M-02', name: 'Band Saw 2' },
  { id: 'M-03', name: 'Circular Saw' },
];

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** FR-25 orders that have logs (not drafts), newest first. */
export async function listOutputOrders(): Promise<OutputOrder[]> {
  return getOrders()
    .filter((o) => o.status !== 'Draft' && o.logIds.length > 0)
    .map((o) => ({
      orderId: o.id,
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

export async function getProductionOutput(order: OutputOrder): Promise<ProductionOutput> {
  return read()[order.orderId] ?? blank(order);
}

export async function saveDraft(o: ProductionOutput): Promise<ProductionOutput> {
  const draft: ProductionOutput = { ...o, status: 'draft' };
  write({ ...read(), [draft.orderId]: draft });
  return draft;
}

export async function saveOutput(o: ProductionOutput, by: string): Promise<ProductionOutput> {
  if (hasErrors(validateOutput(o))) throw new Error('INVALID');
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
  const reopened: ProductionOutput = {
    ...o,
    status: 'draft',
    history: [...o.history, { action: 'REOPENED', by, at: new Date().toISOString(), note: reason.trim() }],
  };
  write({ ...read(), [reopened.orderId]: reopened });
  return reopened;
}
