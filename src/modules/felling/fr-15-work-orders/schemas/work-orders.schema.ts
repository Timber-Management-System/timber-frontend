import type { FellingWorkOrderCreateInput } from '../types/work-orders.types';

export function validateWorkOrder(
  data: FellingWorkOrderCreateInput,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!data.scheduledDate) {
    errors.scheduledDate = 'Scheduled date is required';
  }

  if (!data.site.trim()) {
    errors.site = 'Site is required';
  }

  if (!data.assignedTeam.trim()) {
    errors.assignedTeam = 'Assigned team is required';
  }

  if (data.equipment.length === 0) {
    errors.equipment = 'At least one equipment is required';
  }

  if (!data.supervisor.trim()) {
    errors.supervisor = 'Supervisor is required';
  }

  return errors;
}