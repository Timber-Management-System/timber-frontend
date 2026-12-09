'use client';

import { PageHeader } from '@/shared/components/layout/PageHeader';

export function InventoryHeader() {
  return (
    <PageHeader
      title="Inventory & Ageing Report"
      description="Current stock of logs, work-in-progress and finished timber, with stock ageing."
    />
  );
}
