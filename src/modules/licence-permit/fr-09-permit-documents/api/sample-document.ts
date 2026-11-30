/**
 * SAMPLE DOCUMENT generator for UI preview while no backend file-storage URL exists.
 * Replace this with the real `doc.fileUrl` returned by the database / backend storage.
 */
import type { PermitDocument } from '../types/permit-document.types';

const SAMPLE_URLS = new Map<string, string>();

/** Escape characters that are special inside a PDF literal string `(...)`. */
function pdfText(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, '?').replace(/([\\()])/g, '\\$1');
}

/**
 * SAMPLE DOCUMENT: builds a valid single-page PDF 1.4 Blob in memory so clicking any PDF row
 * (e.g. Compliance_Audit_Q4_2026.pdf) opens a real PDF in the viewer or a new browser tab.
 */
function buildSamplePdfBlob(doc: PermitDocument): Blob {
  const lines = [
    'TIMBERTRACK - SAMPLE DOCUMENT PREVIEW',
    `Document ID : ${doc.docId} (v${doc.version}.0)`,
    `Title       : ${doc.title}`,
    `File Name   : ${doc.fileName}`,
    `Category    : ${doc.category}`,
    `Linked Ref  : ${doc.linkedRef || `All Active Permits (${doc.linkedCount ?? 0})`}`,
    `Uploaded By : ${doc.uploadedBy} (${doc.uploadedAt.slice(0, 10)})`,
    `Status      : ${doc.status}`,
    `Retain Until: ${doc.retainUntil} (BR-09 7+ Years)`,
    `SHA-256     : ${doc.checksumSha256.slice(0, 32)}...`,
    '',
    'Note: This is a sample document generated for UI preview.',
    'Connect doc.fileUrl from the database to display the real uploaded file.',
  ];

  const ops = [
    'BT',
    '/F1 14 Tf',
    '50 750 Td',
    `(${pdfText(lines[0])}) Tj`,
    '/F1 10 Tf',
    '0 -26 Td',
    ...lines.slice(1).flatMap((line) => [`(${pdfText(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${ops.length} >>\nstream\n${ops}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * SAMPLE DOCUMENT: builds a sample SVG image Blob when an IMAGE record has no backend `fileUrl`.
 */
function buildSampleImageBlob(doc: PermitDocument): Blob {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <rect width="800" height="500" fill="#fffbf5" stroke="#d7c6b1" stroke-width="4"/>
  <rect x="24" y="24" width="752" height="68" rx="8" fill="#042b1e"/>
  <text x="44" y="54" fill="#ffffff" font-family="Arial, sans-serif" font-size="18" font-weight="bold">TIMBERTRACK · SAMPLE DOCUMENT IMAGE</text>
  <text x="44" y="76" fill="#a8c7b4" font-family="monospace" font-size="13">${esc(doc.docId)} · ${esc(doc.fileName)}</text>
  <text x="44" y="135" fill="#2a1f18" font-family="Arial, sans-serif" font-size="20" font-weight="bold">${esc(doc.title)}</text>
  <text x="44" y="175" fill="#4a3d33" font-family="Arial, sans-serif" font-size="15">Linked Permit: ${esc(doc.linkedRef || 'N/A')}  |  Status: ${esc(doc.status)}</text>
  <text x="44" y="205" fill="#4a3d33" font-family="Arial, sans-serif" font-size="15">Uploaded By: ${esc(doc.uploadedBy)} (${esc(doc.uploadedAt.slice(0, 10))})</text>
  <text x="44" y="235" fill="#4a3d33" font-family="Arial, sans-serif" font-size="15">Retain Until: ${esc(doc.retainUntil)} (BR-09)</text>
  <rect x="44" y="280" width="712" height="150" rx="8" fill="#f8f1e7" stroke="#e6dacb" stroke-dasharray="6 4"/>
  <text x="400" y="348" text-anchor="middle" fill="#594b3f" font-family="Arial, sans-serif" font-size="16" font-weight="bold">Sample Document Preview (UI Only)</text>
  <text x="400" y="378" text-anchor="middle" fill="#786858" font-family="Arial, sans-serif" font-size="13">Connect doc.fileUrl from the database to display the real uploaded scan.</text>
</svg>`;
  return new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
}

/**
 * Returns a viewable URL for `doc`:
 * 1. Real database/backend `doc.fileUrl` (when connected), or
 * 2. Session-uploaded `blob:` URL, or
 * 3. A generated SAMPLE DOCUMENT Blob URL for UI preview.
 */
export function resolveDocumentFileUrl(doc: PermitDocument, sessionBlobUrl?: string): string {
  if (doc.fileUrl) return doc.fileUrl;
  if (sessionBlobUrl) return sessionBlobUrl;

  const cached = SAMPLE_URLS.get(doc.id);
  if (cached) return cached;

  // SAMPLE DOCUMENT: replace with real database file URL when backend storage is connected.
  const blob = doc.format === 'PDF' ? buildSamplePdfBlob(doc) : buildSampleImageBlob(doc);
  const url = URL.createObjectURL(blob);
  SAMPLE_URLS.set(doc.id, url);
  return url;
}
