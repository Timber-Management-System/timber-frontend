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
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { getCompanyLicences } from '../../fr-04-company-licence/api/companyLicenceApi';
import { listFellingPermits } from '../../fr-05-felling-permit/api/felling-permit.api';
import { listTransportPermits } from '../../fr-08-transport-permit/api/transport-permit.api';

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

const ENDPOINT = '/licence-permit/permit-documents';
const MOCK_KEY = 'fr09-permit-documents-v3';

/** Error code of a failed call, from the mock or the backend (e.g. BR06_PERMIT_EXPIRED, CHECKSUM_MISMATCH). */
export function documentErrorCode(error: unknown): string | undefined {
  return error instanceof MockApiError || error instanceof ApiError ? error.code : undefined;
}

/** In-memory File objects uploaded in the current browser session (never stored in localStorage). */
const PREVIEW_FILES = new Map<string, File>();

/** The stored file of a document, for the preview (backend only; the mock keeps files in memory). */
export async function fetchDocumentFile(doc: PermitDocument): Promise<Blob | undefined> {
  if (USE_MOCK_API || !doc.fileUrl) return getUploadedPreviewFile(doc.id);
  return api.download(`${ENDPOINT}/${encodeURIComponent(doc.id)}/file`);
}

export function getUploadedPreviewFile(docId: string): File | undefined {
  return PREVIEW_FILES.get(docId);
}

const MB = 1024 * 1024;
const COMPLIANCE = 'Nimal Perera';

/**
 * The licences and permits a document can be linked to come from the modules that own them
 * (FR-04 licences, FR-05 felling permits, FR-08 transport permits), so the references and expiry
 * dates here are the same as on those pages.
 */
async function sourcePermits(): Promise<LinkablePermit[]> {
  const today = companyToday();
  const [licences, felling, transport] = await Promise.all([
    getCompanyLicences(),
    listFellingPermits(),
    listTransportPermits(),
  ]);
  return [
    ...licences.map<LinkablePermit>((l) => ({
      ref: l.licenceNumber,
      category: 'COMPANY_LICENCE',
      note: l.issuingAuthority,
      expired: l.expiryDate < today,
      expiryDate: l.expiryDate,
    })),
    ...felling
      .filter((p) => p.status !== 'DRAFT' && p.status !== 'REJECTED')
      .map<LinkablePermit>((p) => ({
        ref: p.permitNo,
        category: 'FELLING_PERMIT',
        note: `${p.site} · ${p.species.join(', ')}`,
        expired: p.validUntil < today || p.status === 'EXPIRED',
        expiryDate: p.validUntil,
      })),
    ...transport
      .filter((p) => p.status !== 'DRAFT' && p.status !== 'REJECTED')
      .map<LinkablePermit>((p) => ({
        ref: p.permitId,
        category: 'TRANSPORT_PERMIT',
        note: p.vehicleAndRoute,
        expired: p.status === 'EXPIRED',
        expiryDate: p.expiryDate,
      })),
  ];
}

/** Notes shown with the sample documents (the same text the source records give). */
const SEED_NOTES: Record<string, string> = {
  'LIC-2026-001': 'Forest Department',
  'LIC-2026-002': 'Central Environmental Authority',
  'LIC-2026-003': 'Department of Motor Traffic',
  'LIC-2024-007': 'Central Environmental Authority',
  'LIC-2026-008': 'Local Authority',
  'FP-2026-001': 'Ratnapura South Lot A · Teak',
  'FP-2026-002': 'Kalutara Ridge Block 2 · Mahogany',
  'FP-2026-003': 'Kegalle Block B · Hora, Teak',
  'FP-2026-004': 'Matara Lowland Reserve · Nadun',
  'FP-2026-005': 'Galle Forest Fringe · Mahogany',
  'FP-2026-006': 'Kegalle Block B · Teak',
  'FP-2025-019': 'Badulla Hill Lot C · Teak',
  'TP-2026-009': 'SP LA-3349 (Kegalle → Yard B)',
  'TP-2026-011': 'WP LD-5518 (Matara → Main Sawmill)',
  'TP-2026-012': 'WP LK-7740 (Kalutara → Yard A)',
  'TP-2026-013': 'WP LG-9012 (Ratnapura → Mill)',
  'TP-2026-014': 'WP LK-4821 (Ratnapura → Mill)',
  'TP-2026-015': 'WP LD-2210 (Kalutara → Main Sawmill)',
};
const noteFor = (ref: string) => SEED_NOTES[ref];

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
  [
    '2026-01-08',
    'COMPANY_LICENCE',
    'Timber dealer licence 2026 - application',
    'Timber_Dealer_Licence_2026_Application.pdf',
    1.6,
    'LIC-2026-001',
    COMPLIANCE,
  ],
  [
    '2026-01-15',
    'COMPANY_LICENCE',
    'Sawmill operating licence (EPL)',
    'Sawmill_EPL_2026.pdf',
    2.1,
    'LIC-2026-002',
    COMPLIANCE,
  ],
  [
    '2026-01-22',
    'COMPANY_LICENCE',
    'Timber transport licence',
    'Timber_Transport_Licence.pdf',
    0.9,
    'LIC-2026-003',
    COMPLIANCE,
  ],
  [
    '2026-02-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - January 2026',
    'Compliance_Report_2026-01.pdf',
    1.4,
    '',
    COMPLIANCE,
  ],
  [
    '2026-02-10',
    'COMPANY_LICENCE',
    'Trade licence certificate',
    'Trade_Licence_Certificate.jpg',
    0.7,
    'LIC-2026-008',
    COMPLIANCE,
  ],
  [
    '2026-02-18',
    'FELLING_PERMIT',
    'Felling permit - Kegalle Block B',
    'Felling_Permit_Kegalle_BlockB.pdf',
    1.5,
    'FP-2026-003',
    'Asela Silva',
  ],
  [
    '2026-03-04',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - February 2026',
    'Compliance_Report_2026-02.pdf',
    1.5,
    '',
    COMPLIANCE,
  ],
  [
    '2026-03-12',
    'FELLING_PERMIT',
    'Felling permit - Ratnapura South Lot A',
    'Felling_Permit_Ratnapura_LotA.pdf',
    1.7,
    'FP-2026-001',
    'Asela Silva',
  ],
  [
    '2026-03-25',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-009 - endorsed',
    'Transport_Permit_TP009_Endorsed.pdf',
    1.0,
    'TP-2026-009',
    'Nuwan Dias',
  ],
  [
    '2026-04-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - March 2026',
    'Compliance_Report_2026-03.pdf',
    1.6,
    '',
    COMPLIANCE,
  ],
  ['2026-04-14', 'COMPANY_LICENCE', 'EPL renewal letter', 'EPL_Renewal_Letter.pdf', 0.5, 'LIC-2026-002', COMPLIANCE],
  [
    '2026-04-21',
    'FELLING_PERMIT',
    'Felling permit - Kalutara Ridge Block 2',
    'Felling_Permit_Kalutara_Block2.pdf',
    1.4,
    'FP-2026-002',
    'Asela Silva',
  ],
  [
    '2026-05-05',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - April 2026',
    'Compliance_Report_2026-04.pdf',
    1.6,
    '',
    COMPLIANCE,
  ],
  [
    '2026-05-13',
    'FELLING_PERMIT',
    'Felling permit - Matara Lowland Reserve',
    'Felling_Permit_Matara_Lowland.jpg',
    2.2,
    'FP-2026-004',
    'Asela Silva',
  ],
  [
    '2026-05-27',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-015 - consignment',
    'Transport_Permit_TP015_Consignment.pdf',
    1.1,
    'TP-2026-015',
    'Nuwan Dias',
  ],
  [
    '2026-06-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - May 2026',
    'Compliance_Report_2026-05.pdf',
    1.7,
    '',
    COMPLIANCE,
  ],
  [
    '2026-06-11',
    'COMPANY_LICENCE',
    'Timber dealer licence - stamped copy',
    'Timber_Dealer_Licence_Stamped.jpg',
    1.2,
    'LIC-2026-001',
    COMPLIANCE,
  ],
  [
    '2026-06-19',
    'FELLING_PERMIT',
    'Felling permit - Badulla Hill Lot C',
    'Felling_Permit_Badulla_LotC.pdf',
    1.6,
    'FP-2025-019',
    'Asela Silva',
  ],
  [
    '2026-07-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - June 2026',
    'Compliance_Report_2026-06.pdf',
    1.8,
    '',
    COMPLIANCE,
  ],
  [
    '2026-07-09',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-011 - consignment',
    'Transport_Permit_TP011_Consignment.pdf',
    0.9,
    'TP-2026-011',
    'Nuwan Dias',
  ],
  [
    '2026-07-16',
    'COMPLIANCE_REPORT',
    'Compliance audit - Q2 2026',
    'Compliance_Audit_Q2_2026.pdf',
    2.9,
    '',
    COMPLIANCE,
  ],
  [
    '2026-07-28',
    'FELLING_PERMIT',
    'Felling permit - Galle Forest Fringe',
    'Felling_Permit_Galle_Fringe.pdf',
    1.3,
    'FP-2026-005',
    'Asela Silva',
  ],
  [
    '2026-08-04',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - July 2026',
    'Compliance_Report_2026-07.pdf',
    1.8,
    '',
    COMPLIANCE,
  ],
  [
    '2026-08-12',
    'COMPANY_LICENCE',
    'Environmental protection licence (CEA)',
    'EPL_CEA_Licence.pdf',
    1.1,
    'LIC-2024-007',
    COMPLIANCE,
  ],
  [
    '2026-08-20',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-012 - endorsed',
    'Transport_Permit_TP012_Endorsed.pdf',
    1.0,
    'TP-2026-012',
    'Nuwan Dias',
  ],
  [
    '2026-09-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - August 2026',
    'Compliance_Report_2026-08.pdf',
    1.9,
    '',
    COMPLIANCE,
  ],
  [
    '2026-09-10',
    'FELLING_PERMIT',
    'Felling permit - Kalutara Ridge signed copy',
    'Felling_Permit_Kalutara_Signed.pdf',
    1.5,
    'FP-2026-002',
    'Asela Silva',
  ],
  [
    '2026-09-24',
    'FELLING_PERMIT',
    'Felling permit - Kalutara Ridge boundary map',
    'Felling_Permit_Kalutara_Map.png',
    3.4,
    'FP-2026-002',
    'Asela Silva',
  ],
  [
    '2026-10-05',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - September 2026',
    'Compliance_Report_2026-09.pdf',
    1.9,
    '',
    COMPLIANCE,
  ],
  [
    '2026-10-14',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-013 - endorsed',
    'Transport_Permit_TP013_Endorsed.pdf',
    1.0,
    'TP-2026-013',
    'Nuwan Dias',
  ],
  [
    '2026-10-22',
    'FELLING_PERMIT',
    'Felling permit application - Kegalle Block B extension',
    'Felling_Permit_Kegalle_Extension.pdf',
    1.6,
    'FP-2026-006',
    'Asela Silva',
  ],
  [
    '2026-10-29',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-013 - checkpoint stamp',
    'Transport_Permit_TP013_Checkpoint.jpg',
    0.8,
    'TP-2026-013',
    'Nuwan Dias',
  ],
  [
    '2026-11-03',
    'COMPLIANCE_REPORT',
    'Monthly compliance report - October 2026',
    'Compliance_Report_2026-10.pdf',
    2.0,
    '',
    COMPLIANCE,
  ],
  [
    '2026-11-06',
    'FELLING_PERMIT',
    'Felling permit - Kegalle Block B survey sheet',
    'Felling_Permit_Kegalle_Survey.pdf',
    1.2,
    'FP-2026-006',
    'Asela Silva',
    true,
  ],
  [
    '2026-11-10',
    'COMPANY_LICENCE',
    'Timber dealer licence 2026 - signed',
    'Timber_Dealer_Licence_2026_Signed.pdf',
    2.4,
    'LIC-2026-001',
    COMPLIANCE,
  ],
  [
    '2026-11-12',
    'FELLING_PERMIT',
    'Felling permit - Ratnapura South signed copy',
    'Felling_Permit_Ratnapura_Signed.pdf',
    1.8,
    'FP-2026-001',
    'Asela Silva',
  ],
  [
    '2026-11-15',
    'TRANSPORT_PERMIT',
    'Transport permit TP-2026-014 - endorsed',
    'Transport_Permit_TP014_Endorsed.pdf',
    1.1,
    'TP-2026-014',
    'Nuwan Dias',
    true,
  ],
  [
    '2026-11-17',
    'COMPLIANCE_REPORT',
    'Compliance audit - Q4 2026',
    'Compliance_Audit_Q4_2026.pdf',
    3.2,
    '',
    COMPLIANCE,
  ],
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
  if (!USE_MOCK_API) return api.list<PermitDocument>(ENDPOINT);
  await mockDelay();
  return readDocs();
}

/** Permits and licences a document can be linked to. */
export async function listLinkablePermits(): Promise<LinkablePermit[]> {
  if (!USE_MOCK_API) return api.get<LinkablePermit[]>(`${ENDPOINT}/linkable-permits`);
  await mockDelay(150);
  return sourcePermits();
}

/** Uploads a scan. It starts as PENDING_REVIEW until the Compliance Officer verifies it. */
export async function uploadPermitDocument(input: UploadInput, { actor }: Actor): Promise<PermitDocument> {
  if (!USE_MOCK_API) {
    const form = new FormData();
    form.append('file', input.file);
    form.append('category', input.category);
    form.append('linkedRef', input.linkedRef);
    form.append('title', input.title);
    form.append('checksumSha256', input.checksumSha256);
    if (input.note) form.append('note', input.note);
    if (input.replacesId) form.append('replacesId', input.replacesId);
    return api.upload<PermitDocument>(ENDPOINT, form);
  }
  await mockDelay(600);
  const permit = (await sourcePermits()).find((p) => p.ref === input.linkedRef);
  if (permit?.expired) throw new MockApiError('BR06_PERMIT_EXPIRED', 409);

  const docs = readDocs();
  const now = new Date().toISOString();
  const docId = nextDocId(docs);
  const superseded = input.replacesId ? docs.find((d) => d.id === input.replacesId) : undefined;
  const id = String(Date.now());
  PREVIEW_FILES.set(id, input.file);

  const doc: PermitDocument = {
    id,
    docId,
    title: input.title,
    fileName: input.file.name,
    fileSize: input.file.size,
    format: fileFormat(input.file.name),
    category: input.category,
    linkedRef: input.linkedRef,
    linkedNote: permit?.note,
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
        note: superseded ? `${superseded.docId}${input.note ? ` - ${input.note}` : ''}` : input.note,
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
    return api.post<PermitDocument>(`${ENDPOINT}/${id}/${action}`, { reason });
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
    return api.post<PermitDocument>(`${ENDPOINT}/${id}/legal-hold`, { active, reason });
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
  if (!USE_MOCK_API) return api.post<PermitDocument>(`${ENDPOINT}/compliance-reports`, input);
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
    // The backend returns the report PDF and logs the download; reload the report for its audit trail.
    const blob = await api.download(`${ENDPOINT}/${encodeURIComponent(report.id)}/file`);
    const doc = await api.get<PermitDocument>(`${ENDPOINT}/${encodeURIComponent(report.id)}`);
    return { blob, fileName: report.fileName, doc };
  }
  await mockDelay();
  const docs = readDocs();
  const ids = new Set(report.includedDocIds ?? []);
  const rows = docs
    .filter((d) => ids.has(d.id))
    .map((d) => [
      d.docId,
      d.title,
      d.fileName,
      d.linkedRef,
      d.linkedNote ?? '',
      d.category,
      d.status,
      d.uploadedAt.slice(0, 10),
      d.retainUntil,
    ]);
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
