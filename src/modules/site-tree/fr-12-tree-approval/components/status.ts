import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';
import type { MarkerTone } from '@/web-requirements/wr-06-map-view';

import type { ApprovalStatus } from '../types/tree';

export const APPROVAL_STATUSES: ApprovalStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'PROTECTED', 'FELLED'];

export const STATUS_TONE: Record<ApprovalStatus, BadgeTone> = {
  PENDING: 'warn',
  APPROVED: 'ok',
  REJECTED: 'crit',
  PROTECTED: 'crit',
  FELLED: 'neutral',
};

export const STATUS_ICON: Record<ApprovalStatus, IconName> = {
  PENDING: 'clock',
  APPROVED: 'check',
  REJECTED: 'blocked',
  PROTECTED: 'shield',
  FELLED: 'axe',
};

export const m3 = (value: number) => `${value.toFixed(2)} m³`;

/** Pin colour on the map, same colours as FR-11. */
export const MAP_TONE: Record<ApprovalStatus, MarkerTone> = {
  PENDING: 'warn',
  APPROVED: 'ok',
  REJECTED: 'neutral',
  PROTECTED: 'crit',
  FELLED: 'neutral',
};
