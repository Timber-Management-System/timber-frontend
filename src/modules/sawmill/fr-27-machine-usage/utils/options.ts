import type { DowntimeReason } from '../types';

export const REASONS: DowntimeReason[] = ['breakdown', 'blade-change', 'power-cut', 'maintenance', 'other'];

/** i18n key for a downtime reason. */
export const reasonKey = (r: DowntimeReason) => `machines.reason.${r}`;
