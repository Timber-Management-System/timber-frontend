import type { BatchCost } from './types/costing.types';

export const formatCurrency = (amount: number) => `Rs. ${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export const formatVolume = (value: number) => `${Number(value.toFixed(3))} m³`;

export const statusLabel = (status: string) => status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');

export const CATEGORIES = [
  { key: 'logs', label: 'Log Cost', description: 'Stock value of the logs used', icon: 'tree' },
  { key: 'labour', label: 'Labour Cost', description: 'Worker wages and production labour', icon: 'users' },
  { key: 'transport', label: 'Transport Cost', description: 'Timber transportation and delivery', icon: 'truck' },
  { key: 'machine', label: 'Machine Cost', description: 'Sawmill machine expenses', icon: 'factory' },
  { key: 'other', label: 'Overhead & Other', description: 'Overheads and other recorded costs', icon: 'wallet' },
] as const;

export function totals(orders: BatchCost[]) {
  const total = orders.reduce((sum, order) => sum + order.total, 0);
  const output = orders.reduce((sum, order) => sum + order.outputM3, 0);
  // Cost per m³ only counts orders that have produced something.
  const producedCost = orders.filter((order) => order.outputM3 > 0).reduce((sum, order) => sum + order.total, 0);
  return {
    total,
    input: orders.reduce((sum, order) => sum + order.inputM3, 0),
    output,
    perOrder: orders.length ? total / orders.length : 0,
    perM3: output > 0 ? producedCost / output : null,
    categories: CATEGORIES.map((category) => {
      const amount = orders.reduce((sum, order) => sum + order[category.key], 0);
      return { ...category, amount, percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0 };
    }),
  };
}
