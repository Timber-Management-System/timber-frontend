import type { ProductionOutput } from '../types';
import { validateOutput } from '../schemas/validateOutput';

const STORAGE_KEY = 'fr26-production-outputs';

export const MACHINES = [
  { id: 'M-01', name: 'Band Saw 1' },
  { id: 'M-02', name: 'Band Saw 2' },
  { id: 'M-03', name: 'Circular Saw' },
];

const SAMPLE_ORDER: ProductionOutput = {
  orderId: 'PO-0012',
  inputLog: {
    logId: 'L-00345',
    species: 'Teak',
    inputVolumeM3: 1.0,
    method: 'smalian',
    barkBasis: 'under-bark',
  },
  machineId: 'M-01',
  lines: [],
  wastage: {
    sawdust: { volumeM3: 0, isByProduct: false },
    slabsEdgings: { volumeM3: 0, isByProduct: false },
    trimmings: { volumeM3: 0, isByProduct: false },
    defects: { volumeM3: 0, isByProduct: false },
  },
  status: 'draft',
};

function readAll(): Record<string, ProductionOutput> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProductionOutput>) : {};
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, ProductionOutput>): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export async function getProductionOutput(
  orderId: string,
): Promise<ProductionOutput> {
  const all = readAll();
  return all[orderId] ?? { ...SAMPLE_ORDER, orderId };
}

export async function saveDraft(o: ProductionOutput): Promise<ProductionOutput> {
  const draft: ProductionOutput = { ...o, status: 'draft' };
  writeAll({ ...readAll(), [draft.orderId]: draft });
  return draft;
}

export async function saveOutput(o: ProductionOutput): Promise<ProductionOutput> {
  const errors = validateOutput(o);
  if (errors.banner || errors.summary || errors.badLineIds.length > 0) {
    throw new Error(errors.banner ?? errors.summary ?? 'Fix the highlighted lines.');
  }
  const saved: ProductionOutput = { ...o, status: 'saved' };
  writeAll({ ...readAll(), [saved.orderId]: saved });
  return saved;
}