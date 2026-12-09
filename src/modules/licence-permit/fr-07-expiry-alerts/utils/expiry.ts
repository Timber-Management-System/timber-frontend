import { diffDays } from '../../../../shared/lib/dates.ts';
import type { AlertSeverity, AlertThreshold, ExpiringDocument } from '../types/expiry.types.ts';

/** Alert thresholds in days before expiry, most distant first. */
export const THRESHOLDS = [30, 14, 7] as const;

/** Whole calendar days until expiry (0 = expires today, negative = already expired). */
export function daysRemaining(expiresOn: string, today: string): number {
  return diffDays(today, expiresOn);
}

/**
 * The alert band a document is in today, or null when it is more than 30 days from expiry.
 * A document is valid THROUGH its expiry date, so day 0 is still "7 days or less".
 */
export function thresholdFor(days: number): AlertThreshold | null {
  if (days < 0) return 'EXPIRED';
  if (days <= 7) return 7;
  if (days <= 14) return 14;
  if (days <= 30) return 30;
  return null;
}

export function severityFor(threshold: AlertThreshold): AlertSeverity {
  if (threshold === 'EXPIRED') return 'expired';
  if (threshold === 7) return 'critical';
  if (threshold === 14) return 'urgent';
  return 'notice';
}

export interface ExpirySummary {
  expiringLicences: number;
  expiringPermits: number;
  /** 14 days or fewer. */
  needsUrgentAttention: number;
  expired: number;
  critical: number;
  urgent: number;
  upcoming: number;
  monitored: number;
}

/** Counts for the dashboard cards. Only ACTIVE documents are monitored. */
export function summarizeExpiry(documents: ExpiringDocument[], today: string): ExpirySummary {
  const s: ExpirySummary = {
    expiringLicences: 0,
    expiringPermits: 0,
    needsUrgentAttention: 0,
    expired: 0,
    critical: 0,
    urgent: 0,
    upcoming: 0,
    monitored: 0,
  };
  for (const doc of documents) {
    if (doc.status !== 'ACTIVE') continue;
    s.monitored += 1;
    const band = thresholdFor(daysRemaining(doc.expiresOn, today));
    if (band === null) continue;
    if (band === 'EXPIRED') {
      s.expired += 1;
      continue;
    }
    if (doc.kind === 'COMPANY_LICENCE') s.expiringLicences += 1;
    else s.expiringPermits += 1;
    if (band === 7) {
      s.critical += 1;
      s.needsUrgentAttention += 1;
    } else if (band === 14) {
      s.urgent += 1;
      s.needsUrgentAttention += 1;
    } else s.upcoming += 1;
  }
  return s;
}
