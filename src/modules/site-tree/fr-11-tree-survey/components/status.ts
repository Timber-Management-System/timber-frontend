/** FR-11 · status badge colours (ok = green, warn = amber, crit = red, neutral = grey) and labels. */
import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { MarkerTone } from '@/web-requirements/wr-06-map-view';

import type { TreeStatus } from '../types/tree-survey.types';

export const STATUSES: TreeStatus[] = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'PROTECTED', 'FELLED'];

export const STATUS_TONE: Record<TreeStatus, BadgeTone> = {
  PENDING_APPROVAL: 'warn',
  APPROVED: 'ok',
  REJECTED: 'crit',
  PROTECTED: 'crit',
  FELLED: 'neutral',
};

/** Pin colours on the tree map: green = approved, amber = waiting, red = protected, grey = rejected / felled. */
export const MAP_TONE: Record<TreeStatus, MarkerTone> = {
  PENDING_APPROVAL: 'warn',
  APPROVED: 'ok',
  REJECTED: 'neutral',
  PROTECTED: 'crit',
  FELLED: 'neutral',
};

export const statusKey = (status: TreeStatus) => `treeSurvey.status.${status}`;

/** Approved and felled trees are locked; the others can still be corrected. */
export const isEditable = (status: TreeStatus) => status !== 'APPROVED' && status !== 'FELLED';
