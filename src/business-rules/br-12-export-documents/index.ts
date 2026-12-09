import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-12: export sales need valid export documents before dispatch (FR-43).
 *
 * Every required document type must be present, approved and not expired on the dispatch date
 * ("YYYY-MM-DD", company time).
 */
export const DEFAULT_REQUIRED_EXPORT_DOCUMENTS = [
  'EXPORT_PERMIT',
  'COMMERCIAL_INVOICE',
  'PACKING_LIST',
  'PHYTOSANITARY',
  'CERTIFICATE_OF_ORIGIN',
] as const;

export interface ExportDocument {
  type: string;
  status: 'APPROVED' | 'PENDING' | 'REJECTED' | string;
  expiresOn?: string | null;
}

export function checkExportDocuments({
  documents,
  dispatchDate,
  required = DEFAULT_REQUIRED_EXPORT_DOCUMENTS,
}: {
  documents: readonly ExportDocument[];
  dispatchDate: string;
  required?: readonly string[];
}): RuleResult {
  for (const type of required) {
    const doc = documents.find((d) => d.type === type && d.status === 'APPROVED');
    if (!doc) return fail('BR-12', 'EXPORT_DOCUMENT_MISSING', 'rules.br12.documentMissing', { type });
    if (doc.expiresOn && dispatchDate > doc.expiresOn) {
      return fail('BR-12', 'EXPORT_DOCUMENT_EXPIRED', 'rules.br12.documentExpired', { type, expiresOn: doc.expiresOn });
    }
  }
  return pass();
}
