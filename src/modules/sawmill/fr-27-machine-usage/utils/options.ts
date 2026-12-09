import { getOrders } from '@/modules/sawmill/fr-25-processing-orders';

import type { DowntimeReason } from '../types';

export const REASONS: DowntimeReason[] = ['breakdown', 'blade-change', 'power-cut', 'maintenance', 'other'];

/** i18n key for a downtime reason. */
export const reasonKey = (r: DowntimeReason) => `machines.reason.${r}`;

/** Processing orders (FR-25) that are being worked on, newest first. */
export function activeOrders(): string[] {
  return getOrders()
    .filter((o) => o.status === 'In progress' || o.status === 'Not Started')
    .map((o) => o.id)
    .sort()
    .reverse();
}

/**
 * Operators: the people named on the FR-25 orders.
 * TODO: read sawmill operators from the users / workers list (FR-01, FR-47) when it is shared.
 */
export function operators(extra: string[] = []): string[] {
  return [...new Set([...getOrders().map((o) => o.operator), ...extra].filter(Boolean))].sort();
}
