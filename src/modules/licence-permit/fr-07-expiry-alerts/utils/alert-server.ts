import type { ExpiringDocument, ExpiryAlert } from '../types/expiry.types.ts';

import { daysRemaining, severityFor, thresholdFor } from './expiry.ts';

/**
 * EXECUTABLE SPEC of what the backend's scheduled job and acknowledge endpoint must do.
 *
 * Used ONLY by the mock API and the tests. With the real backend, NOTHING here runs in the
 * browser: a daily scheduled job on the server does this, alerts are stored in the database, and
 * the frontend only reads them. The frontend never creates alerts or runs timers for them.
 *
 * Rules:
 *  - Only ACTIVE documents are checked.
 *  - The document's band today (30 / 14 / 7 days, or EXPIRED) gets ONE alert. If the job missed
 *    some days it does NOT back-fill older bands: a document 6 days from expiry gets the 7-day
 *    alert only.
 *  - Duplicates are impossible: the alert id is (document, expiry date, threshold), so running
 *    the job twice, or twice in one day, adds nothing. Renewing a document (new expiry date)
 *    starts a fresh set of alerts.
 *  - Alerts are never deleted: acknowledged alerts stay as history.
 */
export interface ExpiryServerState {
  documents: ExpiringDocument[];
  alerts: ExpiryAlert[];
}

export const alertId = (doc: Pick<ExpiringDocument, 'id' | 'expiresOn'>, threshold: string | number): string =>
  `al-${doc.id}-${doc.expiresOn}-${threshold}`;

export function generateAlerts(state: ExpiryServerState, now: Date, today: string): ExpiryServerState {
  const existing = new Set(state.alerts.map((a) => a.id));
  const created: ExpiryAlert[] = [];
  for (const doc of state.documents) {
    if (doc.status !== 'ACTIVE') continue;
    const days = daysRemaining(doc.expiresOn, today);
    const threshold = thresholdFor(days);
    if (threshold === null) continue;
    const id = alertId(doc, threshold);
    if (existing.has(id)) continue;
    existing.add(id);
    created.push({
      id,
      documentId: doc.id,
      documentRef: doc.reference,
      documentKind: doc.kind,
      holder: doc.holder,
      expiresOn: doc.expiresOn,
      threshold,
      severity: severityFor(threshold),
      generatedAt: now.toISOString(),
      daysRemainingAtGeneration: days,
      notificationStatus: 'SENT',
      acknowledgedAt: null,
      acknowledgedBy: null,
    });
  }
  return created.length === 0 ? state : { ...state, alerts: [...created, ...state.alerts] };
}

export type AcknowledgeOutcome =
  | { ok: true; state: ExpiryServerState; alert: ExpiryAlert }
  | { ok: false; state: ExpiryServerState; code: 'NOT_FOUND' };

/** Idempotent: acknowledging twice keeps the first person and time. */
export function acknowledgeAlert(state: ExpiryServerState, id: string, user: string, now: Date): AcknowledgeOutcome {
  const found = state.alerts.find((a) => a.id === id);
  if (!found) return { ok: false, state, code: 'NOT_FOUND' };
  if (found.acknowledgedAt) return { ok: true, state, alert: found };
  const alert: ExpiryAlert = { ...found, acknowledgedAt: now.toISOString(), acknowledgedBy: user };
  return { ok: true, alert, state: { ...state, alerts: state.alerts.map((a) => (a.id === id ? alert : a)) } };
}
