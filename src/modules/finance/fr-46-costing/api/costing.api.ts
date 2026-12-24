/** FR-46 data access: GET /finance/costing, the cost of each processing order. */

import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type { BatchCost } from '../types/costing.types';

interface ApiBatchCost {
  orderId: number;
  orderNo: string;
  status: string;
  inputM3: number;
  outputM3: number;
  logCostLkr: number;
  entriesLkr: Record<string, number>;
  totalLkr: number;
  costPerM3: number | null;
}

const MOCK: ApiBatchCost[] = [
  {
    orderId: 2,
    orderNo: 'PRO-2026-002',
    status: 'IN_PROGRESS',
    inputM3: 8,
    outputM3: 0,
    logCostLkr: 160000,
    entriesLkr: { LABOUR: 32000, MACHINE: 18000 },
    totalLkr: 210000,
    costPerM3: null,
  },
  {
    orderId: 1,
    orderNo: 'PRO-2026-001',
    status: 'COMPLETED',
    inputM3: 12.5,
    outputM3: 8.4,
    logCostLkr: 250000,
    entriesLkr: { LABOUR: 105000, TRANSPORT: 77500, OVERHEAD: 20000 },
    totalLkr: 452500,
    costPerM3: 53869.05,
  },
];

function toBatch(row: ApiBatchCost): BatchCost {
  const entries = new Map(Object.entries(row.entriesLkr ?? {}).map(([key, value]) => [key.toUpperCase(), value]));
  const labour = entries.get('LABOUR') ?? 0;
  const transport = entries.get('TRANSPORT') ?? 0;
  const machine = entries.get('MACHINE') ?? 0;
  return {
    id: String(row.orderId),
    orderNo: row.orderNo,
    status: row.status,
    inputM3: row.inputM3,
    outputM3: row.outputM3,
    logs: row.logCostLkr,
    labour,
    transport,
    machine,
    other: row.totalLkr - row.logCostLkr - labour - transport - machine,
    total: row.totalLkr,
    costPerM3: row.costPerM3,
  };
}

export async function listBatchCosts(): Promise<BatchCost[]> {
  const rows = USE_MOCK_API ? MOCK : await api.get<ApiBatchCost[]>('/finance/costing');
  return rows.map(toBatch);
}
