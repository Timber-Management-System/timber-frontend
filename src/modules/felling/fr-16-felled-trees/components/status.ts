import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';

import type { FelledTreeStatus } from '../types/felled-trees.types';

export const FELLED_STATUSES: FelledTreeStatus[] = ['PENDING_LOGS', 'LOGGED', 'VOIDED'];

export const STATUS_TONE: Record<FelledTreeStatus, BadgeTone> = {
  PENDING_LOGS: 'warn',
  LOGGED: 'ok',
  VOIDED: 'neutral',
};

export const STATUS_ICON: Record<FelledTreeStatus, IconName> = {
  PENDING_LOGS: 'clock',
  LOGGED: 'check',
  VOIDED: 'blocked',
};

/** m³ with up to 3 decimals, e.g. "1.988". */
export const m3 = (value: number) => String(Math.round(value * 1000) / 1000);
