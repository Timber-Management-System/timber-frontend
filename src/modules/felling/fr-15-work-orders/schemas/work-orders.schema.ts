
import type { FellingWorkOrderCreateInput } from '../types/work-orders.types';

export function validateWorkOrder(
  data: FellingWorkOrderCreateInput,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!data.scheduledDate.trim()) {
    errors.scheduledDate = 'validation.required';
  }

  if (!data.site.trim()) {
    errors.site = 'validation.required';
  }

  if (!data.assignedTeam.trim()) {
    errors.assignedTeam = 'validation.required';
  }

  if (data.equipment.length === 0) {
    errors.equipment = 'validation.required';
  }

  if (!data.supervisor.trim()) {
    errors.supervisor = 'validation.required';
  }

  return errors;
}
