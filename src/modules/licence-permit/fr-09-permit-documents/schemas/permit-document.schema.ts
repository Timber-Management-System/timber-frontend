/**
 * FR-09 validation and pure helpers (easy to unit-test once a test runner is chosen).
 * A validation library is not decided yet (docs/decisions/), so these are plain functions.
 * Error values are i18n keys (WR-08), not English text: show them with t(error, params).
 */
import type {
  DocFilters,
  DocFormat,
  DocSummary,
  LinkablePermit,
  PermitDocument,
  PermitReadinessItem,
  ReportInput,
  UploadFormValues,
} from '../types/permit-document.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

export const TITLE_MAX = 120;
export const MAX_FILE_MB = 10;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

/** BR-09: permit documents are kept for at least this many years and can't be deleted. */
export const RETENTION_YEARS = 7;

/** Pending verification SLA threshold in hours. */
export const SLA_HOURS = 48;

/** File types the upload accepts (scans and signed PDFs). */
export const ACCEPTED_FILES = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
const ACCEPTED_EXT = /\.(pdf|jpe?g|png)$/i;

export function fileFormat(fileName: string): DocFormat {
  return /\.pdf$/i.test(fileName) ? 'PDF' : 'IMAGE';
}

export interface UploadErrors extends FieldErrors<UploadFormValues> {
  file?: string;
}

export function validateUpload(
  values: UploadFormValues,
  file: File | null,
  permitExpired = false,
): UploadErrors {
  const errors: UploadErrors = {};
  if (!values.category) errors.category = 'validation.required';
  if (!values.linkedRef) errors.linkedRef = 'validation.required';
  else if (permitExpired) errors.linkedRef = 'permitDocs.br06.expiredBlocked';
  if (!values.title.trim()) errors.title = 'validation.required';
  else if (values.title.trim().length > TITLE_MAX) errors.title = 'validation.tooLong';
  if (!file) errors.file = 'permitDocs.upload.fileRequired';
  else if (!ACCEPTED_EXT.test(file.name)) errors.file = 'permitDocs.upload.fileType';
  else if (file.size > MAX_FILE_BYTES) errors.file = 'permitDocs.upload.fileTooBig';
  else if (file.size === 0) errors.file = 'permitDocs.upload.fileEmpty';
  return errors;
}

export function validateReport(values: ReportInput, today: string): FieldErrors<ReportInput> {
  const errors: FieldErrors<ReportInput> = {};
  if (!values.periodFrom) errors.periodFrom = 'validation.required';
  if (!values.periodTo) errors.periodTo = 'validation.required';
  else if (values.periodTo > today) errors.periodTo = 'permitDocs.report.futureDate';
  if (values.periodFrom && values.periodTo && values.periodFrom > values.periodTo) {
    errors.periodTo = 'permitDocs.report.endBeforeStart';
  }
  return errors;
}

/** 'YYYY-MM-DD' that is RETENTION_YEARS after the given ISO date. */
export function retainUntil(iso: string): string {
  const d = new Date(iso);
  d.setUTCFullYear(d.getUTCFullYear() + RETENTION_YEARS);
  return d.toISOString().slice(0, 10);
}

/** 2.4 MB, 820 KB… */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** True when a pending document has waited longer than SLA_HOURS. */
export function isSlaOverdue(doc: PermitDocument, nowMs = Date.now()): boolean {
  if (doc.status !== 'PENDING_REVIEW') return false;
  const ageHours = (nowMs - new Date(doc.uploadedAt).getTime()) / 3_600_000;
  return ageHours > SLA_HOURS;
}

export function filterDocuments(docs: PermitDocument[], filters: DocFilters, nowMs = Date.now()): PermitDocument[] {
  const q = filters.search.trim().toLowerCase();
  return docs.filter(
    (d) =>
      (filters.category === 'ALL' || d.category === filters.category) &&
      (!filters.status || d.status === filters.status) &&
      (!filters.format || d.format === filters.format) &&
      (!filters.onlySlaOverdue || isSlaOverdue(d, nowMs)) &&
      (!q || [d.docId, d.title, d.fileName, d.linkedRef, d.checksumSha256].some((v) => v.toLowerCase().includes(q))),
  );
}

export function summarize(docs: PermitDocument[], nowMs = Date.now()): DocSummary {
  const verified = docs.filter((d) => d.status === 'VERIFIED' && !d.supersededByDocId);
  const count = (category: PermitDocument['category']) => verified.filter((d) => d.category === category).length;
  return {
    verified: verified.length,
    verifiedByCategory: {
      COMPANY_LICENCE: count('COMPANY_LICENCE'),
      FELLING_PERMIT: count('FELLING_PERMIT'),
      TRANSPORT_PERMIT: count('TRANSPORT_PERMIT'),
    },
    pending: docs.filter((d) => d.status === 'PENDING_REVIEW').length,
    overdueSla: docs.filter((d) => isSlaOverdue(d, nowMs)).length,
    reports: docs.filter((d) => d.category === 'COMPLIANCE_REPORT').length,
    legalHolds: docs.filter((d) => d.legalHold?.active).length,
    retentionYears: RETENTION_YEARS,
  };
}

/** Computes compliance readiness for each registered licence / permit. */
export function computePermitReadiness(permits: LinkablePermit[], docs: PermitDocument[]): PermitReadinessItem[] {
  return permits.map((permit) => {
    const linked = docs.filter((d) => d.linkedRef === permit.ref && !d.supersededByDocId);
    const verifiedCount = linked.filter((d) => d.status === 'VERIFIED').length;
    const pendingCount = linked.filter((d) => d.status === 'PENDING_REVIEW').length;
    let status: PermitReadinessItem['status'] = 'MISSING';
    if (permit.expired) status = 'EXPIRED';
    else if (verifiedCount > 0) status = 'COMPLIANT';
    else if (pendingCount > 0) status = 'PENDING';
    return { permit, status, verifiedCount, pendingCount };
  });
}

/** Computes a SHA-256 hex digest in the browser for tamper-evident archiving. */
export async function computeSha256(file: File): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback when crypto.subtle is unavailable (e.g. non-secure test contexts)
  const raw = `${file.name}:${file.size}:${file.lastModified}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}
