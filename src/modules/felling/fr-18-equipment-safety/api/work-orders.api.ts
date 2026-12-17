/**
 * Felling work orders that FR-18 records link to. The work orders themselves belong to FR-15;
 * FR-18 only reads the open ones.
 */
import { api } from '@/shared/lib/api-client';

import type { WorkOrderOption } from '../types/workflow.types';

import { type BackendWorkOrder, OPEN_WORK_ORDER_STATUSES, toWorkOrderOption } from './backend-mappers';
import { USE_MOCK } from './config';

const WORK_ORDERS_ENDPOINT = '/felling/work-orders'; // FR-15

export const MOCK_WORK_ORDERS: WorkOrderOption[] = [
  { reference: 'WO-2026-038', siteRef: 'SITE-03', siteName: 'Kanneliya Lot 3' },
  { reference: 'WO-2026-041', siteRef: 'SITE-07', siteName: 'Hiniduma Lot 7' },
  { reference: 'WO-2026-044', siteRef: 'SITE-07', siteName: 'Hiniduma Lot 7' },
  { reference: 'WO-2026-047', siteRef: 'SITE-12', siteName: 'Deniyaya Lot 12' },
];

/** Mock lookup: the work order's site, falling back to the first work order. */
export function mockWorkOrder(reference: string): WorkOrderOption {
  return MOCK_WORK_ORDERS.find((w) => w.reference === reference) ?? MOCK_WORK_ORDERS[0];
}

/** Last options read from the backend, so a save can turn the chosen work order number into its id. */
let lastOptions: WorkOrderOption[] = [];

/** Open felling work orders a record can be linked to (FR-15 data: PLANNED or IN_PROGRESS). */
export async function listWorkOrderOptions(): Promise<WorkOrderOption[]> {
  if (USE_MOCK) return [...MOCK_WORK_ORDERS];
  const rows = await api.list<BackendWorkOrder>(WORK_ORDERS_ENDPOINT);
  lastOptions = rows.filter((w) => OPEN_WORK_ORDER_STATUSES.includes(w.status)).map(toWorkOrderOption);
  return [...lastOptions];
}

/** Backend id of an open work order, by its number (e.g. 'WO-2026-0041'). */
export async function workOrderIdOf(reference: string): Promise<number> {
  let option = lastOptions.find((w) => w.reference === reference);
  if (!option) option = (await listWorkOrderOptions()).find((w) => w.reference === reference);
  if (!option?.id) throw new Error(`Work order ${reference} is not open for field records`);
  return Number(option.id);
}
