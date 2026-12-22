'use client';

import { USE_MOCK_API } from '@/shared/lib/api-client';
import { Dashboard as MockDashboard, CreateOrder as MockCreateOrder, RecordOutput as MockRecordOutput } from './Processing';
import { LiveProcessing } from './LiveProcessing';

export function Dashboard() {
  return USE_MOCK_API ? <MockDashboard /> : <LiveProcessing />;
}

export function CreateOrder() {
  return USE_MOCK_API ? <MockCreateOrder /> : <LiveProcessing initialTarget={{ kind: 'new' }} />;
}

export function RecordOutput({ id }: { id: string }) {
  return USE_MOCK_API ? <MockRecordOutput id={id} /> : <LiveProcessing initialTarget={{ kind: 'order', id }} />;
}
