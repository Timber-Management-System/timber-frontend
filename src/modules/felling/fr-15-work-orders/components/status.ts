import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';

import type { WorkOrderStatus } from '../types/work-orders.types';

export const WORK_ORDER_STATUSES: WorkOrderStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

export const STATUS_TONE: Record<WorkOrderStatus, BadgeTone> = {
  PLANNED: 'neutral',
  IN_PROGRESS: 'warn',
  COMPLETED: 'ok',
  CANCELLED: 'neutral',
};

export const STATUS_ICON: Record<WorkOrderStatus, IconName> = {
  PLANNED: 'calendar',
  IN_PROGRESS: 'axe',
  COMPLETED: 'check',
  CANCELLED: 'blocked',
};

export const isOpen = (status: WorkOrderStatus) => status === 'PLANNED' || status === 'IN_PROGRESS';
