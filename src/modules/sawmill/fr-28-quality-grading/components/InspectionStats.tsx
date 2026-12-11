import { StatTiles, type StatTile } from '@/shared/components/ui/StatTiles';

import type { InspectionStats as InspectionStatsData } from '../types';
import { formatVolume } from '../utils/inspection-helpers';

function buildTiles(stats: InspectionStatsData, loading: boolean): StatTile[] {
  const value = (n: number) => (loading ? '–' : n);
  const hint = (text: string) => (loading ? 'Loading…' : text);
  return [
    {
      id: 'pending',
      label: 'Pending Inspections',
      value: value(stats.pending),
      hint: hint(`${stats.dueToday} ${stats.dueToday === 1 ? 'inspection' : 'inspections'} due today`),
      icon: 'clock',
      tone: 'warn',
    },
    {
      id: 'inspected',
      label: 'Inspected Today',
      value: value(stats.inspectedToday),
      hint: hint(`${formatVolume(stats.assessedVolume)} assessed`),
      icon: 'clipboard',
      tone: 'neutral',
    },
    {
      id: 'passed',
      label: 'Passed Inspections',
      value: value(stats.passed),
      hint: hint(`${stats.passRate}% pass rate today`),
      icon: 'check',
      tone: 'ok',
    },
    {
      id: 'rejected',
      label: 'Rejected Inspections',
      value: value(stats.rejected),
      hint: hint(`${formatVolume(stats.isolatedVolume)} isolated from sales`),
      icon: 'blocked',
      tone: 'crit',
    },
  ];
}

/** The four KPI tiles (the shared StatTiles). Demonstration figures plus whatever was submitted in this session. */
export function InspectionStats({ stats, loading }: { stats: InspectionStatsData; loading: boolean }) {
  return <StatTiles label="Inspection statistics" tiles={buildTiles(stats, loading)} />;
}
