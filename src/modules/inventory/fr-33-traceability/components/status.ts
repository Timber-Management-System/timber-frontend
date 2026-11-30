import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { CustodyStepStatus } from '../types/traceability.types';

export const CUSTODY_STEP_TONE: Record<CustodyStepStatus, BadgeTone> = {
  COMPLETED: 'ok',
  IN_PROGRESS: 'warn',
  PENDING: 'neutral',
};
