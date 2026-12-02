import type {
  FellingWorkOrder,
  FellingWorkOrderCreateInput,
} from '../types/work-orders.types';

let workOrders: FellingWorkOrder[] = [];

export async function getWorkOrders(): Promise<FellingWorkOrder[]> {
  return [...workOrders];
}

export async function createWorkOrder(
  data: FellingWorkOrderCreateInput,
): Promise<FellingWorkOrder> {
  const newWorkOrder: FellingWorkOrder = {
    ...data,
    id: crypto.randomUUID(),
    workOrderId: `FWO-${String(workOrders.length + 1).padStart(4, '0')}`,
  };

  workOrders = [...workOrders, newWorkOrder];

  return newWorkOrder;
}

export async function updateWorkOrder(
  id: string,
  data: FellingWorkOrderCreateInput,
): Promise<FellingWorkOrder> {
  const existing = workOrders.find((item) => item.id === id);

  if (!existing) {
    throw new Error('Work order not found');
  }

  const updated: FellingWorkOrder = {
    ...existing,
    ...data,
  };

  workOrders = workOrders.map((item) =>
    item.id === id ? updated : item,
  );

  return updated;
}