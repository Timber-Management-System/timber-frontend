import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { IconName } from '@/shared/components/ui/Icon';

import type { AlertSeverity, ExpiringDocument, ExpiryDocumentKind, NotificationStatus } from '../types/expiry.types';

type T = (key: string, vars?: Record<string, string | number>) => string;

export const KIND_ICON: Record<ExpiryDocumentKind, IconName> = {
  COMPANY_LICENCE: 'file',
  FELLING_PERMIT: 'axe',
  TRANSPORT_PERMIT: 'truck',
};

/** The page that manages each kind of document. */
export const KIND_HREF: Record<ExpiryDocumentKind, string> = {
  COMPANY_LICENCE: '/licence-permit/company-licence',
  FELLING_PERMIT: '/licence-permit/felling-permit',
  TRANSPORT_PERMIT: '/licence-permit/transport-permit',
};

/** Opens the record itself in the module that owns it, or that module's list when the id is unknown. */
export function recordHref(doc: Pick<ExpiringDocument, 'kind' | 'sourceId'> | undefined, kind: ExpiryDocumentKind) {
  const base = KIND_HREF[kind];
  const id = doc?.sourceId;
  if (!id) return base;
  if (kind === 'COMPANY_LICENCE') return `${base}?licence=${encodeURIComponent(id)}`;
  if (kind === 'FELLING_PERMIT') return `${base}/${encodeURIComponent(id)}`;
  return `${base}?permit=${encodeURIComponent(id)}`;
}

export const SEVERITY_TONE: Record<AlertSeverity, BadgeTone> = {
  notice: 'neutral',
  urgent: 'warn',
  critical: 'crit',
  expired: 'crit',
};

export const NOTIFICATION_TONE: Record<NotificationStatus, BadgeTone> = { SENT: 'ok', PENDING: 'warn', FAILED: 'crit' };

export function daysText(days: number, t: T): string {
  const n = Math.abs(days);
  if (days < 0) return t(n === 1 ? 'expiry.days.expiredOne' : 'expiry.days.expiredMany', { n });
  if (days === 0) return t('expiry.days.today');
  return t(days === 1 ? 'expiry.days.leftOne' : 'expiry.days.leftMany', { n });
}
