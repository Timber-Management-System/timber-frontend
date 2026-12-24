'use client';

import type { ReactNode } from 'react';

import { Card } from '@/shared/components/ui/Card';
import { useRecord } from '@/shared/hooks/useRecord';

import { listBatchCosts } from '../api/costing.api';
import type { BatchCost } from '../types/costing.types';
import { CostBreakdownView } from './CostBreakdownView';
import { CostDetailsView } from './CostDetailsView';
import { IndividualLogCostDetailsView } from './IndividualLogCostDetailsView';

/** The costing screens that have a route of their own load the figures here. */
function WithCosts({ children }: { children: (orders: BatchCost[]) => ReactNode }) {
  const { data, error, loading } = useRecord(listBatchCosts);
  if (!data) return <Card>{loading ? 'Loading…' : error}</Card>;
  return <>{children(data)}</>;
}

export function CostBreakdownPage() {
  return <WithCosts>{(orders) => <CostBreakdownView orders={orders} />}</WithCosts>;
}

export function CostDetailsPage() {
  return <WithCosts>{(orders) => <CostDetailsView orders={orders} />}</WithCosts>;
}

export function IndividualCostDetailsPage() {
  return <WithCosts>{(orders) => <IndividualLogCostDetailsView orders={orders} />}</WithCosts>;
}
