/**
 * FR-09 backend calls. Components never call fetch directly; they use these functions.
 *
 * While NEXT_PUBLIC_USE_MOCK_API=true (the default) everything runs on mock data kept in the browser
 * (src/shared/lib/mock-store.ts), so upload / verify / reject / generate work and survive a reload.
 * Only file metadata is stored in the mock, never the file itself.
 *
 * There is no delete function on purpose (BR-09): permit documents are kept for 7+ years and are
 * only corrected by a logged adjustment (a rejected scan stays in the archive; upload a new one).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { fileFormat, retainUntil } from '../schemas/permit-document.schema';
import type {
  AuditEntry,
  DocCategory,
  DocDecision,
  LinkablePermit,
  PermitDocument,
  ReportInput,
  UploadCategory,
  UploadInput,
} from '../types/permit-document.types';

const ENDPOINT = '/licence-permit/permit-documents'; // TODO: real path from docs/api/
const MOCK_KEY = 'fr09-permit-documents-v2';

/** Error code thrown until the backend contract for file upload / download exists. */
export const NOT_READY = 'ENDPOINT_NOT_READY';

/** In-memory preview URLs for files uploaded in the current browser session (never stored in localStorage). */
const PREVIEW_URLS = new Map<string, string>();

export function getDocumentPreviewUrl(docId: string): string | undefined {
  return PREVIEW_URLS.get(docId);
}

const MB = 1024 * 1024;
const COMPLIANCE = 'Nimal Perera';

/** TODO: load these from FR-04 (licences), FR-05 (felling permits) and FR-08 (transport permits). */
const PERMITS: LinkablePermit[] = [
  { ref: 'LIC-2025-099', category: 'COMPANY_LICENCE', note: 'Dept. of Forest (Expired)', expired: true, expiryDate: '2025-12-31' },
  { ref: 'LIC-2026-001', category: 'COMPANY_LICENCE', note: 'Dept. of Forest' },
  { ref: 'LIC-2026-002', category: 'COMPANY_LICENCE', note: 'Central Environmental Authority' },
  { ref: 'LIC-2026-003', category: 'COMPANY_LICENCE', note: 'Divisional Secretariat' },
  { ref: 'LIC-2026-004', category: 'COMPANY_LICENCE', note: 'Registrar of Companies' },
  { ref: 'LIC-2026-005', category: 'COMPANY_LICENCE', note: 'Dept. of Commerce' },
  { ref: 'FP-2026-011', category: 'FELLING_PERMIT', note: 'Mahogany - 80 m³' },
  { ref: 'FP-2026-012', category: 'FELLING_PERMIT', note: 'Teak - 120 m³' },
  { ref: 'FP-2026-013', category: 'FELLING_PERMIT', note: 'Jak - 60 m³' },
  { ref: 'FP-2026-014', category: 'FELLING_PERMIT', note: 'Teak - 95 m³' },
  { ref: 'FP-2026-015', category: 'FELLING_PERMIT', note: 'Eucalyptus - 200 m³' },
  { ref: 'FP-2026-016', category: 'FELLING_PERMIT', note: 'Mahogany - 70 m³' },
  { ref: 'FP-2026-017', category: 'FELLING_PERMIT', note: 'Pine - 140 m³' },
  { ref: 'FP-2026-018', category: 'FELLING_PERMIT', note: 'Teak - 110 m³' },
  { ref: 'FP-2026-019', category: 'FELLING_PERMIT', note: 'Teak - 150 m³' },
  { ref: 'TP-2026-009', category: 'TRANSPORT_PERMIT', note: 'Per trip' },
  { ref: 'TP-2026-010', category: 'TRANSPORT_PERMIT', note: 'Per trip' },
  { ref: 'TP-2026-011', category: 'TRANSPORT_PERMIT', note: 'Monthly' },
  { ref: 'TP-2026-012', category: 'TRANSPORT_PERMIT', note: 'Per trip' },
  { ref: 'TP-2026-013', category: 'TRANSPORT_PERMIT', note: 'Per trip' },
  { ref: 'TP-2026-014', category: 'TRANSPORT_PERMIT', note: 'Per trip' },
];

const noteFor = (ref: string) => PERMITS.find((p) => p.ref === ref)?.note;

type SeedRow = [
  date: string,
  category: DocCategory,
  title: string,
  fileName: string,
  sizeMb: number,
  linkedRef: string,
  by: string,
  pending?: boolean,
];

const SEED: SeedRow[] = [
  ['2026-01-08', 'COMPANY_LICENCE', 'Forestry licence 2026 - application', 'Forestry_Licence_2026_Application.pdf', 1.6, 'LIC-2026-001', COMPLIANCE],
  ['2026-01-15', 'COMPANY_LICENCE', 'Sawmill operating licence (EPL)', 'Sawmill_EPL_2026.pdf', 2.1, 'LIC-2026-002', COMPLIANCE],
  ['2026-01-22', 'COMPANY_LICENCE', 'Timber dealer licence', 'Timber_Dealer_Licence.pdf', 0.9, 'LIC-2026-003', COMPLIANCE],
  ['2026-02-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - January 2026', 'Compliance_Report_2026-01.pdf', 1.4, '', COMPLIANCE],
  ['2026-02-10', 'COMPANY_LICENCE', 'Business registration certificate', 'Business_Registration_Certificate.jpg', 0.7, 'LIC-2026-004', COMPLIANCE],
  ['2026-02-18', 'FELLING_PERMIT', 'Felling permit - Lot A Kegalle', 'Felling_Permit_LotA_Kegalle.pdf', 1.5, 'FP-2026-011', 'Asela Bandara'],
  ['2026-03-04', 'COMPLIANCE_REPORT', 'Monthly compliance report - February 2026', 'Compliance_Report_2026-02.pdf', 1.5, '', COMPLIANCE],
  ['2026-03-12', 'FELLING_PERMIT', 'Felling permit - Lot C Ratnapura', 'Felling_Permit_LotC_Ratnapura.pdf', 1.7, 'FP-2026-012', 'Asela Bandara'],
  ['2026-03-25', 'TRANSPORT_PERMIT', 'Transport permit TP009 - endorsed', 'Transport_Permit_TP009_Endorsed.pdf', 1.0, 'TP-2026-009', 'Nuwan Silva'],
  ['2026-04-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - March 2026', 'Compliance_Report_2026-03.pdf', 1.6, '', COMPLIANCE],
  ['2026-04-14', 'COMPANY_LICENCE', 'EPL renewal letter', 'EPL_Renewal_Letter.pdf', 0.5, 'LIC-2026-002', COMPLIANCE],
  ['2026-04-21', 'FELLING_PERMIT', 'Felling permit - Lot D Kurunegala', 'Felling_Permit_LotD_Kurunegala.pdf', 1.4, 'FP-2026-013', 'Asela Bandara'],
  ['2026-05-05', 'COMPLIANCE_REPORT', 'Monthly compliance report - April 2026', 'Compliance_Report_2026-04.pdf', 1.6, '', COMPLIANCE],
  ['2026-05-13', 'FELLING_PERMIT', 'Felling permit - Lot E Matale', 'Felling_Permit_LotE_Matale.jpg', 2.2, 'FP-2026-014', 'Asela Bandara'],
  ['2026-05-27', 'TRANSPORT_PERMIT', 'Transport permit TP010 - endorsed', 'Transport_Permit_TP010_Endorsed.pdf', 1.1, 'TP-2026-010', 'Nuwan Silva'],
  ['2026-06-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - May 2026', 'Compliance_Report_2026-05.pdf', 1.7, '', COMPLIANCE],
  ['2026-06-11', 'COMPANY_LICENCE', 'Timber dealer licence - stamped copy', 'Timber_Dealer_Licence_Stamped.jpg', 1.2, 'LIC-2026-003', COMPLIANCE],
  ['2026-06-19', 'FELLING_PERMIT', 'Felling permit - Lot F Badulla', 'Felling_Permit_LotF_Badulla.pdf', 1.6, 'FP-2026-015', 'Asela Bandara'],
  ['2026-07-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - June 2026', 'Compliance_Report_2026-06.pdf', 1.8, '', COMPLIANCE],
  ['2026-07-09', 'TRANSPORT_PERMIT', 'Transport permit TP011 - monthly', 'Transport_Permit_TP011_Monthly.pdf', 0.9, 'TP-2026-011', 'Nuwan Silva'],
  ['2026-07-16', 'COMPLIANCE_REPORT', 'Compliance audit - Q2 2026', 'Compliance_Audit_Q2_2026.pdf', 2.9, '', COMPLIANCE],
  ['2026-07-28', 'FELLING_PERMIT', 'Felling permit - Lot G Galle', 'Felling_Permit_LotG_Galle.pdf', 1.3, 'FP-2026-016', 'Asela Bandara'],
  ['2026-08-04', 'COMPLIANCE_REPORT', 'Monthly compliance report - July 2026', 'Compliance_Report_2026-07.pdf', 1.8, '', COMPLIANCE],
  ['2026-08-12', 'COMPANY_LICENCE', 'Export licence 2026', 'Export_Licence_2026.pdf', 1.1, 'LIC-2026-005', COMPLIANCE],
  ['2026-08-20', 'TRANSPORT_PERMIT', 'Transport permit TP012 - endorsed', 'Transport_Permit_TP012_Endorsed.pdf', 1.0, 'TP-2026-012', 'Nuwan Silva'],
  ['2026-09-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - August 2026', 'Compliance_Report_2026-08.pdf', 1.9, '', COMPLIANCE],
  ['2026-09-10', 'FELLING_PERMIT', 'Felling permit - Lot H Monaragala', 'Felling_Permit_LotH_Monaragala.pdf', 1.5, 'FP-2026-017', 'Asela Bandara'],
  ['2026-09-24', 'FELLING_PERMIT', 'Felling permit - Lot H boundary map', 'Felling_Permit_LotH_Map.png', 3.4, 'FP-2026-017', 'Asela Bandara'],
  ['2026-10-05', 'COMPLIANCE_REPORT', 'Monthly compliance report - September 2026', 'Compliance_Report_2026-09.pdf', 1.9, '', COMPLIANCE],
  ['2026-10-14', 'TRANSPORT_PERMIT', 'Transport permit TP013 - endorsed', 'Transport_Permit_TP013_Endorsed.pdf', 1.0, 'TP-2026-013', 'Nuwan Silva'],
  ['2026-10-22', 'FELLING_PERMIT', 'Felling permit - Lot J Anuradhapura', 'Felling_Permit_LotJ_Anuradhapura.pdf', 1.6, 'FP-2026-018', 'Asela Bandara'],
  ['2026-10-29', 'TRANSPORT_PERMIT', 'Transport permit TP013 - return trip', 'Transport_Permit_TP013_Return.jpg', 0.8, 'TP-2026-013', 'Nuwan Silva'],
  ['2026-11-03', 'COMPLIANCE_REPORT', 'Monthly compliance report - October 2026', 'Compliance_Report_2026-10.pdf', 2.0, '', COMPLIANCE],
  ['2026-11-06', 'FELLING_PERMIT', 'Felling permit - Lot J survey sheet', 'Felling_Permit_LotJ_Survey.pdf', 1.2, 'FP-2026-018', 'Asela Bandara', true],
  ['2026-11-10', 'COMPANY_LICENCE', 'Forestry licence 2026 - signed', 'Forestry_Licence_2026_Signed.pdf', 2.4, 'LIC-2026-001', COMPLIANCE],
  ['2026-11-12', 'FELLING_PERMIT', 'Felling permit - Lot B Ratnapura', 'Felling_Permit_LotB_Ratnapura.pdf', 1.8, 'FP-2026-019', 'Asela Bandara'],
  ['2026-11-15', 'TRANSPORT_PERMIT', 'Transport permit TP014 - endorsed', 'Transport_Permit_TP014_Endorsed.pdf', 1.1, 'TP-2026-014', 'Nuwan Silva', true],
  ['2026-11-17', 'COMPLIANCE_REPORT', 'Compliance audit - Q4 2026', 'Compliance_Audit_Q4_2026.pdf', 3.2, '', COMPLIANCE],
];

const FIRST_SEED_NUMBER = 44 - SEED.length + 1;
const docIdFor = (n: number) => `DOC-2026-${String(n).padStart(3, '0')}`;

function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

function seedHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  const part = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return (part(h1) + part(h2) + part(h1 ^ h2) + part(h1 + h2)).repeat(2);
}

function seed(): PermitDocument[] {
  const docs: PermitDocument[] = SEED.map(([date, category, title, fileName, sizeMb, linkedRef, by, pending], i) => {
    const uploadedAt = `${date}T04:30:00Z`;
    const report = category === 'COMPLIANCE_REPORT';
    const docId = docIdFor(FIRST_SEED_NUMBER + i);
    const audit: AuditEntry[] = [{ at: uploadedAt, action: report ? 'GENERATED' : 'UPLOADED', by }];
    if (!report && !pending) audit.push({ at: addDays(uploadedAt, 1), action: 'VERIFIED', by: COMPLIANCE });
    const hasHold = docId === 'DOC-2026-041';
    if (hasHold) {
      audit.push({
        at: addDays(uploadedAt, 2),
        action: 'LEGAL_HOLD_PLACED',
        by: COMPLIANCE,
        note: 'Annual Dept. of Forest audit inspection',
      });
    }
    return {
      id: String(i + 1),
      docId,
      title,
      fileName,
      fileSize: Math.round(sizeMb * MB),
      format: fileFormat(fileName),
      category,
      linkedRef,
      linkedNote: linkedRef ? noteFor(linkedRef) : undefined,
      uploadedAt,
      uploadedBy: by,
      status: report ? 'REGULATOR_READY' : pending ? 'PENDING_REVIEW' : 'VERIFIED',
      retainUntil: retainUntil(uploadedAt),
      version: 1,
      checksumSha256: seedHash(`${docId}:${fileName}`),
      legalHold: hasHold
        ? {
            active: true,
            reason: 'Annual Dept. of Forest audit inspection',
            by: COMPLIANCE,
            at: addDays(uploadedAt, 2),
          }
        : undefined,
      audit,
    };
  });
  return docs
    .map((doc) => {
      if (doc.category !== 'COMPLIANCE_REPORT') return doc;
      const included = docs.filter(
        (d) => d.category !== 'COMPLIANCE_REPORT' && d.status === 'VERIFIED' && d.uploadedAt < doc.uploadedAt,
      );
      return {
        ...doc,
        includedDocIds: included.map((d) => d.id),
        linkedCount: new Set(included.map((d) => d.linkedRef)).size,
      };
    })
    .reverse();
}

const readDocs = () => readMock(MOCK_KEY, seed);

function nextDocId(docs: PermitDocument[]): string {
  const year = new Date().getFullYear();
  const prefix = `DOC-${year}-`;
  const max = docs
    .filter((d) => d.docId.startsWith(prefix))
    .reduce((n, d) => Math.max(n, Number(d.docId.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function changeMockDoc(id: string, change: (doc: PermitDocument) => PermitDocument): PermitDocument {
  const docs = readDocs();
  const current = docs.find((d) => d.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  const updated = change(current);
  writeMock(
    MOCK_KEY,
    docs.map((d) => (d.id === id ? updated : d)),
  );
  return updated;
}

/**
 * `actor` is only used by the mock to fill in the audit trail. The real backend takes the user
 * from the login session and ignores it.
 */
export interface Actor {
  actor: string;
}

export async function listPermitDocuments(): Promise<PermitDocument[]> {
  if (!USE_MOCK_API) return api.get<PermitDocument[]>(ENDPOINT);
  await mockDelay();
  return readDocs();
}

/** Permits and licences a document can be linked to. */
export async function listLinkablePermits(): Promise<LinkablePermit[]> {
  if (!USE_MOCK_API) return api.get<LinkablePermit[]>(`${ENDPOINT}/linkable-permits`); // TODO: confirm path
  await mockDelay(150);
  return PERMITS;
}

/** Uploads a scan. It starts as PENDING_REVIEW until the Compliance Officer verifies it. */
export async function uploadPermitDocument(input: UploadInput, { actor }: Actor): Promise<PermitDocument> {
  if (!USE_MOCK_API) {
    // TODO: needs multipart/form-data support in src/shared/lib/api-client.ts (shared file: ask an
    // admin) and the upload path from docs/api/. Until then the real upload is not available.
    throw new Error(NOT_READY);
  }
  await mockDelay(600);
  const permit = PERMITS.find((p) => p.ref === input.linkedRef);
  if (permit?.expired) throw new MockApiError('BR06_PERMIT_EXPIRED', 409);

  const docs = readDocs();
  const now = new Date().toISOString();
  const docId = nextDocId(docs);
  const superseded = input.replacesId ? docs.find((d) => d.id === input.replacesId) : undefined;
  const id = String(Date.now());

  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    PREVIEW_URLS.set(id, URL.createObjectURL(input.file));
  }

  const doc: PermitDocument = {
    id,
    docId,
    title: input.title,
    fileName: input.file.name,
    fileSize: input.file.size,
    format: fileFormat(input.file.name),
    category: input.category,
    linkedRef: input.linkedRef,
    linkedNote: noteFor(input.linkedRef),
    uploadedAt: now,
    uploadedBy: actor,
    status: 'PENDING_REVIEW',
    retainUntil: retainUntil(now),
    note: input.note,
    version: superseded ? superseded.version + 1 : 1,
    replacesDocId: superseded?.docId,
    checksumSha256: input.checksumSha256,
    audit: [
      {
        at: now,
        action: 'UPLOADED',
        by: actor,
        note: superseded ? `${superseded.docId}${input.note ? ` — ${input.note}` : ''}` : input.note,
      },
    ],
  };

  const nextDocs = superseded
    ? docs.map((d) =>
        d.id === superseded.id
          ? {
              ...d,
              supersededByDocId: docId,
              audit: [...d.audit, { at: now, action: 'ADJUSTED' as const, by: actor, note: docId }],
            }
          : d,
      )
    : docs;

  writeMock(MOCK_KEY, [doc, ...nextDocs]);
  return doc;
}

/** Verify (sign off) or reject a pending document. Enforces Maker-Checker (uploadedBy !== actor). */
export async function decidePermitDocument(
  id: string,
  decision: DocDecision,
  reason: string,
  { actor }: Actor,
): Promise<PermitDocument> {
  if (!USE_MOCK_API) {
    const action = decision === 'VERIFIED' ? 'verify' : 'reject';
    return api.post<PermitDocument>(`${ENDPOINT}/${id}/${action}`, { reason }); // TODO: confirm path
  }
  await mockDelay();
  return changeMockDoc(id, (doc) => {
    if (doc.status !== 'PENDING_REVIEW') throw new MockApiError('ALREADY_DECIDED', 409);
    if (doc.uploadedBy === actor) throw new MockApiError('MAKER_CHECKER_VIOLATION', 403);
    return {
      ...doc,
      status: decision,
      decisionReason: reason || undefined,
      audit: [...doc.audit, { at: new Date().toISOString(), action: decision, by: actor, note: reason || undefined }],
    };
  });
}

/** Place or release a BR-09 Legal Hold on a document (logged in the audit trail). */
export async function setDocumentLegalHold(
  id: string,
  active: boolean,
  reason: string,
  { actor }: Actor,
): Promise<PermitDocument> {
  if (!USE_MOCK_API) {
    return api.post<PermitDocument>(`${ENDPOINT}/${id}/legal-hold`, { active, reason }); // TODO: confirm path
  }
  await mockDelay();
  const now = new Date().toISOString();
  return changeMockDoc(id, (doc) => ({
    ...doc,
    legalHold: active ? { active: true, reason, by: actor, at: now } : { active: false, reason, by: actor, at: now },
    audit: [
      ...doc.audit,
      { at: now, action: active ? 'LEGAL_HOLD_PLACED' : 'LEGAL_HOLD_RELEASED', by: actor, note: reason || undefined },
    ],
  }));
}

/**
 * Builds a compliance report from the verified documents in the period. Every row links back to
 * its permit / licence ID, so the regulator can trace it (BR-03, BR-09).
 */
export async function generateComplianceReport(input: ReportInput, { actor }: Actor): Promise<PermitDocument> {
  if (!USE_MOCK_API) return api.post<PermitDocument>(`${ENDPOINT}/compliance-reports`, input); // TODO: confirm path
  await mockDelay(700);
  const docs = readDocs();
  const day = (iso: string) => iso.slice(0, 10);
  const included = docs.filter(
    (d) =>
      d.category !== 'COMPLIANCE_REPORT' &&
      d.status === 'VERIFIED' &&
      (input.scope === 'ALL' || d.category === input.scope) &&
      day(d.uploadedAt) >= input.periodFrom &&
      day(d.uploadedAt) <= input.periodTo,
  );
  const now = new Date().toISOString();
  const docId = nextDocId(docs);
  const fileName = `Compliance_Report_${input.periodFrom}_${input.periodTo}.pdf`;
  const doc: PermitDocument = {
    id: String(Date.now()),
    docId,
    title: `Compliance report ${input.periodFrom} - ${input.periodTo}`,
    fileName,
    fileSize: 200 * 1024 + included.length * 60 * 1024,
    format: 'PDF',
    category: 'COMPLIANCE_REPORT',
    linkedRef: '',
    linkedCount: new Set(included.map((d) => d.linkedRef)).size,
    includedDocIds: included.map((d) => d.id),
    periodFrom: input.periodFrom,
    periodTo: input.periodTo,
    uploadedAt: now,
    uploadedBy: actor,
    status: 'REGULATOR_READY',
    retainUntil: retainUntil(now),
    version: 1,
    checksumSha256: seedHash(`${docId}:${fileName}:${now}`),
    audit: [{ at: now, action: 'GENERATED', by: actor }],
  };
  writeMock(MOCK_KEY, [doc, ...docs]);
  return doc;
}

export interface ReportDownload {
  blob: Blob;
  fileName: string;
  /** The report with the download added to its audit trail. */
  doc: PermitDocument;
}

/**
 * Downloads a compliance report. The mock builds a CSV of the documents in the report
 * (the real backend will return the signed PDF).
 */
export async function downloadComplianceReport(
  report: PermitDocument,
  columns: string[],
  { actor }: Actor,
): Promise<ReportDownload> {
  if (!USE_MOCK_API) {
    // TODO: binary download path from docs/api/ (the api client only handles JSON today).
    throw new Error(NOT_READY);
  }
  await mockDelay();
  const docs = readDocs();
  const ids = new Set(report.includedDocIds ?? []);
  const rows = docs
    .filter((d) => ids.has(d.id))
    .map((d) => [d.docId, d.title, d.fileName, d.linkedRef, d.linkedNote ?? '', d.category, d.status, d.uploadedAt.slice(0, 10), d.retainUntil]);
  const csv = [columns, ...rows]
    .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const updated = changeMockDoc(report.id, (doc) => ({
    ...doc,
    audit: [...doc.audit, { at: new Date().toISOString(), action: 'DOWNLOADED', by: actor }],
  }));
  return {
    blob: new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }),
    fileName: report.fileName.replace(/\.pdf$/i, '.csv'),
    doc: updated,
  };
}

/** Category of the permits a category of document links to (used by the upload form). */
export function permitsFor(permits: LinkablePermit[], category: UploadCategory | ''): LinkablePermit[] {
  return category ? permits.filter((p) => p.category === category) : [];
}

/** Builds a structured JSON Audit Pack manifest for regulators & external auditors. */
export function buildAuditPackManifest(report: PermitDocument, allDocs: PermitDocument[]): Blob {
  const ids = new Set(report.includedDocIds ?? []);
  const included = allDocs.filter((d) => ids.has(d.id));
  const manifest = {
    standard: 'TimberTrack-BR09-AuditPack-v1',
    generatedAt: new Date().toISOString(),
    report: {
      docId: report.docId,
      title: report.title,
      periodFrom: report.periodFrom,
      periodTo: report.periodTo,
      checksumSha256: report.checksumSha256,
      retainUntil: report.retainUntil,
      auditTrail: report.audit,
    },
    includedDocuments: included.map((d) => ({
      docId: d.docId,
      version: `v${d.version}.0`,
      title: d.title,
      fileName: d.fileName,
      category: d.category,
      linkedPermitRef: d.linkedRef,
      linkedNote: d.linkedNote,
      status: d.status,
      checksumSha256: d.checksumSha256,
      legalHold: Boolean(d.legalHold?.active),
      retainUntil: d.retainUntil,
      auditTrail: d.audit,
    })),
  };
  return new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json;charset=utf-8' });
}
