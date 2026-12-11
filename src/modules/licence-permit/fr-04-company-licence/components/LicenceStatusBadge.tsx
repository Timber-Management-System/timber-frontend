'use client';

import { Badge } from '@/shared/components/ui/Badge';
import type { Translator } from '@/web-requirements/wr-08-multi-language';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { CompanyLicence, LicenceStatus } from '../types/companyLicence';

export const STATUS_TONE: Record<LicenceStatus, 'ok' | 'warn' | 'crit'> = {
  active: 'ok',
  'expiring-soon': 'warn',
  expired: 'crit',
};

export function LicenceStatusBadge({ licence }: { licence: Pick<CompanyLicence, 'status'> }) {
  const t = useT();
  return <Badge tone={STATUS_TONE[licence.status]}>{t(`licences.status.${licence.status}`)}</Badge>;
}

/** "12 days left", "Expires today", "Expired 3 days ago". */
export function daysLeftText(t: Translator, licence: Pick<CompanyLicence, 'daysLeft'>): string {
  if (licence.daysLeft === 0) return t('licences.days.today');
  if (licence.daysLeft < 0) return t('licences.days.ago', { days: -licence.daysLeft });
  return t('licences.days.left', { days: licence.daysLeft });
}
