import type { BadgeTone } from '@/shared/components/ui/Badge';

import type { AlertSeverity, AlertThreshold, ExpiryDocumentKind, NotificationStatus } from '../types/expiry.types';

export const KIND_LABEL: Record<ExpiryDocumentKind, string> = {
  COMPANY_LICENCE: 'Company licence',
  FELLING_PERMIT: 'Felling permit',
  TRANSPORT_PERMIT: 'Transport permit',
};

/** The page that manages each kind of document (no per-document detail route exists yet). */
export const KIND_HREF: Record<ExpiryDocumentKind, string> = {
  COMPANY_LICENCE: '/licence-permit/company-licence',
  FELLING_PERMIT: '/licence-permit/felling-permit',
  TRANSPORT_PERMIT: '/licence-permit/transport-permit',
};

export const SEVERITY_TONE: Record<AlertSeverity, BadgeTone> = {
  notice: 'neutral',
  urgent: 'warn',
  critical: 'crit',
  expired: 'crit',
};

export const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  notice: '30-day notice',
  urgent: '14-day urgent',
  critical: '7-day critical',
  expired: 'Expired',
};

export const thresholdLabel = (t: AlertThreshold): string => (t === 'EXPIRED' ? 'Expired' : `${t} days`);

export const NOTIFICATION_LABEL: Record<NotificationStatus, string> = {
  SENT: 'Sent',
  PENDING: 'Pending',
  FAILED: 'Delivery failed',
};
export const NOTIFICATION_TONE: Record<NotificationStatus, BadgeTone> = { SENT: 'ok', PENDING: 'warn', FAILED: 'crit' };

export function daysText(days: number): string {
  if (days < 0) return `Expired ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ago`;
  if (days === 0) return 'Expires today';
  return `${days} ${days === 1 ? 'day' : 'days'} left`;
}
