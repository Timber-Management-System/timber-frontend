import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { PermitScope, TransportPermitStatus } from '../types/transport-permit.types';

export const PERMIT_STATUS_TONE: Record<TransportPermitStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PENDING: 'warn',
  ACTIVE: 'ok',
  IN_TRANSIT: 'warn',
  EXPIRED: 'crit',
  REJECTED: 'crit',
};

export const PERMIT_STATUS_LABEL: Record<TransportPermitStatus, string> = {
  DRAFT: 'Draft',
  PENDING: 'Pending',
  ACTIVE: 'Active',
  IN_TRANSIT: 'In Transit',
  EXPIRED: 'Expired',
  REJECTED: 'Rejected',
};

export const PERMIT_SCOPE_LABEL: Record<PermitScope, string> = {
  PER_TRIP: 'Per Trip',
  PER_CONSIGNMENT: 'Per Consignment',
};

export const isEditable = (status: TransportPermitStatus) =>
  status === 'DRAFT' || status === 'PENDING';
