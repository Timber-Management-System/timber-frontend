/** FR-10 · status badge colours (ok = green, warn = amber, neutral = grey), labels and names. */
import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { OwnershipType, SiteLot, SiteStatus } from '../types/site-lot.types';

export const OWNERSHIP: OwnershipType[] = ['STATE', 'PRIVATE', 'LEASED'];

export const STATUS_TONE: Record<SiteStatus, BadgeTone> = {
  ACTIVE: 'ok',
  QUOTA_USED: 'warn',
  SURVEY_PENDING: 'neutral',
  CLOSED: 'neutral',
};

export const statusKey = (status: SiteStatus) => `siteLot.status.${status}`;

/** "Site A / Lot 4" – how a site/lot is named on every screen (wireframes S-03.1, S-03.8). */
export const siteLotName = (s: Pick<SiteLot, 'siteName' | 'lotNumber'>) => `${s.siteName} / ${s.lotNumber}`;
