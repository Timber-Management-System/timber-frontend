import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';

import type { ReplantingStatus } from '../types/replanting.types';

export const REPLANT_STATUSES: ReplantingStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

export const STATUS_TONE: Record<ReplantingStatus, BadgeTone> = {
  PLANNED: 'neutral',
  IN_PROGRESS: 'warn',
  COMPLETED: 'ok',
  CANCELLED: 'neutral',
};

export const STATUS_ICON: Record<ReplantingStatus, IconName> = {
  PLANNED: 'calendar',
  IN_PROGRESS: 'clock',
  COMPLETED: 'check',
  CANCELLED: 'blocked',
};

/** Survival below this % is flagged for re-planting gaps. */
export const SURVIVAL_WARN = 80;
