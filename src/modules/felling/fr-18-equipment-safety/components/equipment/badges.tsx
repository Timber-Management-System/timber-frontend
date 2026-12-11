import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';

import { useFr18T } from '../../i18n/t';
import type { EquipmentCondition } from '../../types/equipment-usage.types';

export { RecordStatusBadge as UsageStatusBadge } from '../common/RecordStatusBadge';

const CONDITION_TONE: Record<EquipmentCondition, BadgeTone> = {
  GOOD: 'ok',
  NEEDS_SERVICE: 'warn',
  BREAKDOWN: 'crit',
};

export function ConditionBadge({ condition }: { condition: EquipmentCondition }) {
  const t = useFr18T();
  return <Badge tone={CONDITION_TONE[condition]}>{t(`equipment.conditions.${condition}`)}</Badge>;
}
