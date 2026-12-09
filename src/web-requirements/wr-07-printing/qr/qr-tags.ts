'use client';

/**
 * WR-07: print-ready QR tags (log tags, tree tags) as an A4 PDF. The QR codes are drawn with
 * qrcode.react (already a dependency) in a hidden spot, copied, then placed on a PdfDocument
 * label sheet with dashed cut lines.
 *
 *   await downloadQrTags('log-tags-TREE-031', {
 *     title: 'Log tags', subtitle: 'TREE-031 · Kegalle Block B / Lot 4', footer: 'TimberTrack',
 *     tags: [{ value: 'LOG-2026-0101', lines: ['TREE-031 · Teak', '4.2 m × 48 cm'] }],
 *   });
 *
 * The QR holds only the code itself (e.g. "LOG-2026-0101"), so any scanner (WR-04) can look it up.
 */
import { QRCodeCanvas } from 'qrcode.react';
import { createElement, Fragment } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

import { PdfDocument } from '../pdf/pdf-document';

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** One sharp QR image per value (pixel size `size`, quiet zone included). */
export async function qrCanvases(values: string[], size = 300): Promise<HTMLCanvasElement[]> {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        createElement(
          Fragment,
          null,
          values.map((value, i) =>
            createElement(QRCodeCanvas, { key: `${i}-${value}`, value, size, level: 'M', marginSize: 2 }),
          ),
        ),
      ),
    );
    await nextFrame(); // QRCodeCanvas draws in an effect
    return [...host.querySelectorAll('canvas')].map((source) => {
      const copy = document.createElement('canvas');
      copy.width = source.width;
      copy.height = source.height;
      copy.getContext('2d')?.drawImage(source, 0, 0);
      return copy;
    });
  } finally {
    root.unmount();
    host.remove();
  }
}

export interface QrTag {
  /** What the QR holds and the big code printed beside it, e.g. "LOG-2026-0101". */
  value: string;
  /** Short lines under the code (tree, species, size, permit). */
  lines: string[];
}

/** Builds the tag sheet and downloads it as "<fileName>.pdf". */
export async function downloadQrTags(
  fileName: string,
  sheet: { title: string; subtitle?: string; footer?: string; tags: QrTag[]; columns?: number },
): Promise<void> {
  const images = await qrCanvases(sheet.tags.map((tag) => tag.value));
  const doc = new PdfDocument({ title: sheet.title, footer: sheet.footer });
  doc.heading(sheet.title, undefined, sheet.subtitle);
  doc.labels(
    sheet.tags.map((tag, i) => ({ qr: images[i], code: tag.value, lines: tag.lines })),
    sheet.columns ?? 2,
  );
  await doc.download(fileName);
}
