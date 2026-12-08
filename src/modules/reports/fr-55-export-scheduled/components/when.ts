'use client';

import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ScheduleTiming } from '../utils/schedule';

/** "Every Monday at 07:00", "Every day at 18:00", "On day 1 of every month at 06:30". */
export function useWhen() {
  const t = useT();
  return (s: ScheduleTiming) => {
    if (s.frequency === 'DAILY') return t('exports.when.DAILY', { time: s.time });
    if (s.frequency === 'WEEKLY') return t('exports.when.WEEKLY', { day: t(`exports.weekday.${s.day}`), time: s.time });
    return t('exports.when.MONTHLY', { day: s.day, time: s.time });
  };
}
