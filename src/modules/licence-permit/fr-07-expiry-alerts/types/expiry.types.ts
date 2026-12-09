/**
 * FR-07 licence & permit expiry alert types.
 *
 * The backend contract is not published yet (docs/api/README.md): these shapes are the frontend's
 * PROPOSAL, written up in docs/api/fr-06-fr-07-proposed-contract.md. Dates are calendar dates
 * ("YYYY-MM-DD") in the company time zone; timestamps are ISO date-times.
 */
export type ExpiryDocumentKind = 'COMPANY_LICENCE' | 'FELLING_PERMIT' | 'TRANSPORT_PERMIT';

export interface ExpiringDocument {
  id: string;
  /** Number shown to users, e.g. "FP-2026-001". */
  reference: string;
  kind: ExpiryDocumentKind;
  /** Id of the record in the module that owns it (FR-04 licence, FR-05 / FR-08 permit), for "Open record". */
  sourceId?: string;
  holder: string;
  issuedOn: string;
  /** Last day the document is valid. */
  expiresOn: string;
  /** INACTIVE = renewed, cancelled or superseded: never alerted on. */
  status: 'ACTIVE' | 'INACTIVE';
}

/** The three required thresholds, plus the one-time alert when the date has passed. */
export type AlertThreshold = 30 | 14 | 7 | 'EXPIRED';
export type AlertSeverity = 'notice' | 'urgent' | 'critical' | 'expired';
export type NotificationStatus = 'SENT' | 'PENDING' | 'FAILED';

export interface ExpiryAlert {
  id: string;
  documentId: string;
  documentRef: string;
  documentKind: ExpiryDocumentKind;
  holder: string;
  /** The expiry date this alert was raised for (a renewal starts a new cycle of alerts). */
  expiresOn: string;
  threshold: AlertThreshold;
  severity: AlertSeverity;
  /** ISO date-time the server generated it. */
  generatedAt: string;
  daysRemainingAtGeneration: number;
  notificationStatus: NotificationStatus;
  /** null until someone acknowledges it. Stored on the server, so it survives reloads and devices. */
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
}
