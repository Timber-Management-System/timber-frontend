/**
 * FR-15 · Work order form checks. Returns i18n keys (t(error)); the backend checks the same rules.
 * No imports, so the tests run with `node --test`.
 */
import type { FellingWorkOrder, WorkOrderFormValues, WorkOrderInput } from '../types/work-orders.types';

export type WorkOrderErrors = Partial<Record<keyof WorkOrderFormValues, string>>;

export const MAX_TARGET_TREES = 500;

/**
 * @param today company date "YYYY-MM-DD"; a new order cannot be scheduled before it.
 * @param isNew false when editing (an order already started may keep its past date).
 */
export function validateWorkOrder(values: WorkOrderFormValues, today: string, isNew: boolean): WorkOrderErrors {
  const errors: WorkOrderErrors = {};
  if (!values.scheduledDate) errors.scheduledDate = 'validation.required';
  else if (isNew && values.scheduledDate < today) errors.scheduledDate = 'workOrders.error.pastDate';
  if (!values.siteLotId) errors.siteLotId = 'validation.required';
  if (!values.teamId) errors.teamId = 'validation.required';
  if (!values.coordinator) errors.coordinator = 'validation.required';
  if (values.equipment.length === 0) errors.equipment = 'workOrders.error.equipment';
  const target = Number(values.targetTrees);
  if (values.targetTrees.trim() === '') errors.targetTrees = 'validation.required';
  else if (!Number.isInteger(target) || target < 1 || target > MAX_TARGET_TREES) {
    errors.targetTrees = 'workOrders.error.target';
  }
  return errors;
}

export function toFormValues(order: FellingWorkOrder | null, today: string, coordinator = ''): WorkOrderFormValues {
  return {
    scheduledDate: order?.scheduledDate ?? today,
    siteLotId: order?.siteLotId ?? '',
    teamId: order?.teamId ?? '',
    coordinator: order?.coordinator ?? coordinator,
    equipment: order?.equipment ?? ['Chainsaw'],
    targetTrees: order ? String(order.targetTrees) : '',
    notes: order?.notes ?? '',
  };
}

export function toInput(values: WorkOrderFormValues): WorkOrderInput {
  return {
    scheduledDate: values.scheduledDate,
    siteLotId: values.siteLotId,
    teamId: values.teamId,
    coordinator: values.coordinator,
    equipment: values.equipment,
    targetTrees: Number(values.targetTrees),
    notes: values.notes.trim(),
  };
}
