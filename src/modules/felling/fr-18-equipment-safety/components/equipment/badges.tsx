import { t } from '../../i18n/t';
import type { EquipmentCondition } from '../../types/equipment-usage.types';
import { StatusBadge, type BadgeTone } from '../common/StatusBadge';

export { RecordStatusBadge as UsageStatusBadge } from '../common/RecordStatusBadge';

const CONDITION_TONE: Record<EquipmentCondition, BadgeTone> = {
  GOOD: 'ok',
  NEEDS_SERVICE: 'warn',
  BREAKDOWN: 'crit',
};

export function ConditionBadge({ condition }: { condition: EquipmentCondition }) {
  return <StatusBadge tone={CONDITION_TONE[condition]}>{t(`equipment.conditions.${condition}`)}</StatusBadge>;
}
