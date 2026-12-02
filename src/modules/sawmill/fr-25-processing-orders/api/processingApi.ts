import { getTrips } from '../../fr-24-log-receiving/api/receivingApi';
import { logs } from '../../fr-24-log-receiving/api/mockReceivingData';

import type { Order } from '../types/processing.types';

// ---------- Local Storage Configuration ----------

const KEY = 'fr25-orders-v1';

// ---------- Sample Processing Orders ----------

const demoOrders: Order[] = [
  {
    id: 'PO-2026-0043',
    date: '2026-11-24',
    location: 'Sawmill A / Line 1',
    operator: 'A. Perera',
    logIds: [],
    status: 'Draft',
    outputs: [],
    draftStep: 0,
  },

  {
    id: 'PO-2026-0042',
    date: '2026-11-23',
    location: 'Sawmill A / Line 1',
    operator: 'A. Perera',
    logIds: ['LOG-008', 'LOG-009'],
    status: 'In progress',

    outputs: [
      {
        id: 'OUT-001',
        product: 'Planks',
        grade: 'A',
        length: 2400,
        width: 150,
        thickness: 25,
        quantity: 20,
        volume: 0.180,
      },
      {
        id: 'OUT-002',
        product: 'Beams',
        grade: 'B',
        length: 2400,
        width: 100,
        thickness: 100,
        quantity: 5,
        volume: 0.120,
      },
      {
        id: 'OUT-003',
        product: 'By-product: chips',
        grade: 'N/A',
        length: 0,
        width: 0,
        thickness: 0,
        quantity: 0,
        volume: 0.054,
      },
    ],
  },

  {
    id: 'PO-2026-0041',
    date: '2026-11-22',
    location: 'Sawmill A / Line 1',
    operator: 'S. Fernando',
    logIds: ['LOG-010'],
    status: 'Not Started',
    outputs: [],
  },

  {
    id: 'PO-2026-0040',
    date: '2026-11-21',
    location: 'Sawmill A / Line 1',
    operator: 'A. Perera',
    logIds: ['LOG-011', 'LOG-012'],
    status: 'Completed',

    outputs: [
      {
        id: 'OUT-004',
        product: 'Planks',
        grade: 'A',
        length: 2400,
        width: 150,
        thickness: 25,
        quantity: 40,
        volume: 0.360,
      },
      {
        id: 'OUT-005',
        product: 'Beams',
        grade: 'B',
        length: 2400,
        width: 100,
        thickness: 100,
        quantity: 10,
        volume: 0.240,
      },
      {
        id: 'OUT-006',
        product: 'By-product: sawdust',
        grade: 'N/A',
        length: 0,
        width: 0,
        thickness: 0,
        quantity: 0,
        volume: 0.080,
      },
    ],
  },
];

// ---------- Shared Log Data ----------

export { logs };

// ---------- Calculate Total Input Volume ----------

export const volume = (ids: string[]) =>
  ids.reduce(
    (sum, id) => sum + (logs[id]?.volume ?? 0),
    0
  );

// ---------- Retrieve Processing Orders ----------

export function getOrders(): Order[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const data = JSON.parse(
      localStorage.getItem(KEY) || '[]'
    );

    const orders: Order[] = Array.isArray(data)
      ? data
      : [];

    const received = new Set(
      availableLogs().map((log) => log.id)
    );

    // Add sample orders without duplicating existing
    // orders or assigning the same logs twice.

    const additions = demoOrders.filter(
      (order) =>
        !orders.some(
          (existing) =>
            existing.id === order.id ||
            (
              existing.status !== 'Draft' &&
              order.status !== 'Draft' &&
              existing.logIds.some((id) =>
                order.logIds.includes(id)
              )
            )
        ) &&
        order.logIds.every((id) => received.has(id))
    );

    const merged = [...orders, ...additions];

    if (additions.length) {
      localStorage.setItem(
        KEY,
        JSON.stringify(merged)
      );
    }

    return merged;

  } catch {
    return [];
  }
}

// ---------- Retrieve Received Logs from FR-24 ----------

export function availableLogs() {
  const received = new Set(
    getTrips()
      .filter((trip) => trip.status === 'Completed')
      .flatMap((trip) => trip.received)
  );

  return Object.values(logs).filter(
    (log) => received.has(log.id)
  );
}

// ---------- Save Processing Order ----------

export function saveOrder(order: Order) {
  const orders = getOrders();

  const previous = orders.find(
    (existing) => existing.id === order.id
  );

  // Prevent changes to completed orders.

  if (previous?.status === 'Completed') {
    throw new Error(
      'Completed orders cannot be edited.'
    );
  }

  // Validate selected input logs.

  if (
    (
      order.status !== 'Draft' &&
      !order.logIds.length
    ) ||
    new Set(order.logIds).size !== order.logIds.length
  ) {
    throw new Error('Select valid input logs.');
  }

  const available = new Set(
    availableLogs().map((log) => log.id)
  );

  // Draft orders do not reserve logs.
  // Finalized orders reserve their selected logs.

  if (
    order.status !== 'Draft' &&
    order.logIds.some(
      (id) =>
        !available.has(id) ||
        orders.some(
          (existing) =>
            existing.id !== order.id &&
            existing.status !== 'Draft' &&
            existing.logIds.includes(id)
        )
    )
  ) {
    throw new Error(
      'An input log is no longer available.'
    );
  }

  // Ensure output volume does not exceed input volume.

  if (
    order.outputs.reduce(
      (sum, output) => sum + output.volume,
      0
    ) >
    volume(order.logIds) + 1e-9
  ) {
    throw new Error(
      'Output exceeds input volume.'
    );
  }

  // Save the new or updated order.

  localStorage.setItem(
    KEY,
    JSON.stringify([
      order,
      ...orders.filter(
        (existing) => existing.id !== order.id
      ),
    ])
  );
}

// ---------- Generate Processing Order ID ----------

export function nextId() {
  return `PO-${new Date().getFullYear()}-${String(Date.now())}`;
}

// ---------- Reset FR-25 Demo Data ----------

export function resetDemo(): Order[] {
  if (typeof window === 'undefined') {
    return [];
  }

  // Reset only FR-25 local demonstration data.
  // FR-24 receipt data remains untouched.

  localStorage.removeItem(KEY);

  return getOrders();
}