import type { DowntimeReason } from '../types';

export const REASON_LABELS: Record<DowntimeReason, string> = {
  breakdown: 'Breakdown',
  'blade-change': 'Blade change',
  'power-cut': 'Power cut',
  maintenance: 'Maintenance',
  other: 'Other',
};

// TEMPORARY lists. Operators come from the users module (FR-01),
// orders from processing orders (FR-25).
export const OPERATORS: string[] = ['Kamal', 'Nimal', 'Sunil'];
export const ORDERS: string[] = ['PO-0012', 'PO-0013', 'PO-0014'];