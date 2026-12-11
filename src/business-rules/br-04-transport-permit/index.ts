import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-04: transport needs a valid transport permit AND a delivery note (FR-08, FR-20, FR-21).
 *
 * Dates are "YYYY-MM-DD" calendar dates in company time (Asia/Colombo). A permit is valid through
 * its last day. Expiry itself is BR-06; this rule reports it with the transport wording.
 */
export interface TransportDocumentsInput {
  transportPermitRef?: string | null;
  /** Last valid day of the transport permit. */
  permitValidUntil?: string | null;
  /** First valid day, when the permit is issued ahead of time. */
  permitValidFrom?: string | null;
  deliveryNoteRef?: string | null;
  /** The day the trip leaves. */
  tripDate: string;
}

export function checkTransportDocuments(input: TransportDocumentsInput): RuleResult {
  const permit = input.transportPermitRef?.trim();
  if (!permit) return fail('BR-04', 'TRANSPORT_PERMIT_MISSING', 'rules.br04.permitMissing');
  if (input.permitValidFrom && input.tripDate < input.permitValidFrom) {
    return fail('BR-04', 'TRANSPORT_PERMIT_NOT_STARTED', 'rules.br04.permitNotStarted', {
      reference: permit,
      validFrom: input.permitValidFrom,
    });
  }
  if (!input.permitValidUntil || input.tripDate > input.permitValidUntil) {
    return fail('BR-04', 'TRANSPORT_PERMIT_EXPIRED', 'rules.br04.permitExpired', {
      reference: permit,
      validUntil: input.permitValidUntil ?? '',
    });
  }
  if (!input.deliveryNoteRef?.trim()) {
    return fail('BR-04', 'DELIVERY_NOTE_MISSING', 'rules.br04.deliveryNoteMissing', { reference: permit });
  }
  return pass();
}
