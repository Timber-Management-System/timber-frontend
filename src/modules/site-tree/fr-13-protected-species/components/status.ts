import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';

import type { SpeciesAuthority, SpeciesStatus } from '../types/species';

export const SPECIES_STATUSES: SpeciesStatus[] = ['PROTECTED', 'RESTRICTED', 'DELISTED'];
export const AUTHORITIES: SpeciesAuthority[] = ['FOREST', 'WILDLIFE', 'OTHER'];

export const STATUS_TONE: Record<SpeciesStatus, BadgeTone> = {
  PROTECTED: 'crit',
  RESTRICTED: 'warn',
  DELISTED: 'neutral',
};

export const STATUS_ICON: Record<SpeciesStatus, IconName> = {
  PROTECTED: 'shield',
  RESTRICTED: 'warning',
  DELISTED: 'clock',
};
