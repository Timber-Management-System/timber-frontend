/**
 * SAMPLE DOCUMENT generator for UI preview while no backend file-storage URL exists.
 * Replace with `doc.fileUrl` once backend file storage is connected.
 */

let cachedSamplePdfUrl: string | undefined;

/**
 * SAMPLE DOCUMENT: builds a constant, valid PDF 1.4 Blob URL in memory so clicking any PDF row
 * (e.g. Compliance_Audit_Q4_2026.pdf) opens a real PDF in the viewer or a new browser tab.
 */
export function getSamplePdfUrl(): string {
  if (cachedSamplePdfUrl) return cachedSamplePdfUrl;

  const lines = [
    'TIMBERTRACK - SAMPLE DOCUMENT PREVIEW',
    '',
    'This is a sample PDF document generated for UI preview.',
    'Connect doc.fileUrl from the database to display the real uploaded file.',
  ];
  const ops = [
    'BT',
    '/F1 14 Tf',
    '50 750 Td',
    `(${lines[0]}) Tj`,
    '/F1 10 Tf',
    '0 -26 Td',
    ...lines.slice(1).flatMap((line) => [`(${line}) Tj`, '0 -18 Td']),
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

  cachedSamplePdfUrl = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  return cachedSamplePdfUrl;
}

/** Validates that a backend file URL uses http(s) before passing it to href/src. */
export function safeExternalFileUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw, typeof window === 'undefined' ? 'https://localhost' : window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch {
    return undefined;
  }
  return undefined;
}
