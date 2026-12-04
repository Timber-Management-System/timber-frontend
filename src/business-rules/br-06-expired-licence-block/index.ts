import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-06: expired licences or permits block related transactions (FR-06, FR-07).
 *
 * Dates are calendar dates ("YYYY-MM-DD") in the company time zone (Asia/Colombo). A document is
 * valid THROUGH its expiry date and expired from the next day. The backend has the final say.
 */
export function checkDocumentNotExpired(input: {
  documentRef: string;
  /** Expiry date, "YYYY-MM-DD". */
  expiresOn: string;
  /** The date the transaction happens on, "YYYY-MM-DD" (today in Colombo, or the felling date). */
  onDate: string;
}): RuleResult {
  if (input.onDate > input.expiresOn) {
    return fail('BR-06', 'DOCUMENT_EXPIRED', 'rules.br06.documentExpired', {
      reference: input.documentRef,
      expiresOn: input.expiresOn,
    });
  }
  return pass();
}
