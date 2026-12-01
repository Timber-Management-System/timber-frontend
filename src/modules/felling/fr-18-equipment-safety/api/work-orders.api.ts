/**
 * Felling work orders that FR-18 records link to. The work orders themselves belong to FR-15;
 * FR-18 only reads the open ones.
 */
import { api } from '@/shared/lib/api-client';

import type { WorkOrderOption } from '../types/workflow.types';

import { USE_MOCK } from './config';

const WORK_ORDERS_ENDPOINT = '/felling/work-orders'; // TODO: real path from docs/api/ (owned by FR-15)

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

/** Open felling work orders a record can be linked to (FR-15 data). */
export async function listWorkOrderOptions(): Promise<WorkOrderOption[]> {
  if (USE_MOCK) return [...MOCK_WORK_ORDERS];
  return api.get<WorkOrderOption[]>(WORK_ORDERS_ENDPOINT, { query: { status: 'OPEN' } });
}
