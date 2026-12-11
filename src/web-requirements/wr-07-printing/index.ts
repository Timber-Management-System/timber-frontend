/**
 * WR-07 Printable delivery notes, invoices, credit notes, statements and reports.
 *   - PrintSheet / PrintButton: print the document shown on screen (browser print).
 *   - PdfDocument: build a print-ready A4 PDF file and download it (no print dialog needed).
 *   - downloadQrTags: a PDF sheet of QR tags (log tags, tree tags) to print and cut out.
 */
export { noPrint, PrintButton, PrintSheet, printSheet } from './components/PrintSheet';
export { PdfDocument, type PdfColumn } from './pdf/pdf-document';
export { downloadQrTags, qrCanvases, type QrTag } from './qr/qr-tags';
