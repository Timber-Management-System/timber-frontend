/**
 * WR-07: a print-ready A4 PDF drawn in the browser, with no PDF library. Each page is drawn on a
 * canvas with the app's own fonts (so Sinhala and Tamil text shape correctly), then saved as a
 * high-resolution page image inside a real PDF file (pdf-file.ts) that prints at 100 % on A4.
 *
 *   const doc = new PdfDocument({ title: 'Delivery note DN-2026-088', footer: 'TimberTrack' });
 *   doc.heading('Delivery note', 'DN-2026-088');
 *   doc.fields([['Customer', 'ABC Furniture'], ['Date', '09/12/2026']]);
 *   doc.table([{ label: 'Item' }, { label: 'Qty', align: 'right', width: 0.15 }], rows);
 *   doc.signatures(['Dispatched by', 'Driver', 'Received by']);
 *   await doc.download('DN-2026-088');
 *
 * Colours come from the theme tokens (--tt-*), so the PDF matches the screen.
 */
import { A4, buildPdf, type PdfPageImage } from './pdf-file';

/** Canvas pixels per PDF point: 2.5 ≈ 180 dpi, sharp on paper and a reasonable file size. */
const SCALE = 2.5;
const MARGIN = 40;
const CONTENT_WIDTH = A4.width - MARGIN * 2;
const FOOTER_SPACE = 34;

/** Small-caps style labels, but units keep their case ("m³" must not become "M³"). */
const caps = (text: string) => text.toUpperCase().replace(/M([²³])/g, 'm$1');

export interface PdfColumn {
  label: string;
  /** Share of the table width (0–1). Columns without one share what is left. */
  width?: number;
  align?: 'left' | 'right' | 'center';
}

interface Theme {
  text: string;
  muted: string;
  line: string;
  header: string;
  brand: string;
  body: string;
  heading: string;
  mono: string;
}

function theme(): Theme {
  const root = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body);
  const v = (name: string, fallback: string) => root.getPropertyValue(name).trim() || fallback;
  return {
    text: v('--tt-text-primary', 'black'),
    muted: v('--tt-text-muted', 'dimgray'),
    line: v('--tt-border-default', 'lightgray'),
    header: v('--tt-surface-header', 'whitesmoke'),
    brand: v('--tt-green-700', 'darkgreen'),
    body: body.fontFamily || 'sans-serif',
    heading: v('--font-heading', body.fontFamily || 'sans-serif'),
    mono: v('--font-mono', 'monospace'),
  };
}

export class PdfDocument {
  private readonly pages: HTMLCanvasElement[] = [];
  private ctx!: CanvasRenderingContext2D;
  private y = MARGIN;
  private readonly theme: Theme;

  constructor(private readonly options: { title: string; footer?: string; author?: string }) {
    this.theme = theme();
    this.addPage();
  }

  /** Big title with an optional reference (e.g. the document number) on the right. */
  heading(title: string, reference?: string, subtitle?: string): this {
    const ctx = this.ctx;
    ctx.fillStyle = this.theme.brand;
    ctx.fillRect(MARGIN, this.y, CONTENT_WIDTH, 3);
    this.y += 18;
    this.font(20, 800, 'heading');
    ctx.fillStyle = this.theme.text;
    ctx.fillText(title, MARGIN, this.y + 16);
    if (reference) {
      this.font(13, 700, 'mono');
      ctx.textAlign = 'right';
      ctx.fillText(reference, MARGIN + CONTENT_WIDTH, this.y + 14);
      ctx.textAlign = 'left';
    }
    this.y += 26;
    if (subtitle) {
      this.font(10, 400);
      ctx.fillStyle = this.theme.muted;
      this.y = this.wrap(subtitle, MARGIN, this.y + 10, CONTENT_WIDTH, 13) + 2;
    }
    this.y += 10;
    return this;
  }

  /** Label / value pairs in two (or `columns`) columns, e.g. customer, vehicle, driver. */
  fields(pairs: [string, string][], columns = 2): this {
    const colWidth = CONTENT_WIDTH / columns;
    for (let i = 0; i < pairs.length; i += columns) {
      const row = pairs.slice(i, i + columns);
      const height = Math.max(...row.map(([, value]) => this.measureLines(value, colWidth - 12, 10.5) * 14)) + 16;
      this.ensure(height);
      row.forEach(([label, value], c) => {
        const x = MARGIN + c * colWidth;
        this.font(8, 700);
        this.ctx.fillStyle = this.theme.muted;
        this.ctx.fillText(caps(label), x, this.y + 9);
        this.font(10.5, 600);
        this.ctx.fillStyle = this.theme.text;
        this.wrap(value || '-', x, this.y + 23, colWidth - 12, 14);
      });
      this.y += height + 4;
    }
    this.y += 6;
    return this;
  }

  /** A section label with a thin rule under it. */
  section(title: string): this {
    this.ensure(40);
    this.y += 6;
    this.font(11, 800, 'heading');
    this.ctx.fillStyle = this.theme.text;
    this.ctx.fillText(title, MARGIN, this.y + 11);
    this.y += 17;
    this.rule();
    this.y += 8;
    return this;
  }

  paragraph(text: string, size = 10): this {
    this.font(size, 400);
    const lines = this.measureLines(text, CONTENT_WIDTH, size);
    this.ensure(lines * (size + 4) + 6);
    this.ctx.fillStyle = this.theme.text;
    this.y = this.wrap(text, MARGIN, this.y + size, CONTENT_WIDTH, size + 4) + 6;
    return this;
  }

  /** A table that continues on the next page (with its heading row) when it runs out of room. */
  table(columns: PdfColumn[], rows: string[][], footer?: string[]): this {
    const given = columns.reduce((sum, c) => sum + (c.width ?? 0), 0);
    const open = columns.filter((c) => c.width === undefined).length;
    const widths = columns.map((c) => (c.width ?? (1 - given) / Math.max(1, open)) * CONTENT_WIDTH);
    const pad = 6;

    const drawRow = (cells: string[], kind: 'head' | 'body' | 'foot') => {
      const size = kind === 'head' ? 8 : 9.5;
      this.font(size, kind === 'body' ? 400 : 700);
      const lines = Math.max(1, ...cells.map((cell, i) => this.measureLines(cell, widths[i] - pad * 2, size)));
      const height = lines * (size + 3.5) + pad * 2;
      if (kind !== 'head' && this.y + height > A4.height - MARGIN - FOOTER_SPACE) {
        this.addPage();
        drawRow(
          columns.map((c) => caps(c.label)),
          'head',
        );
        this.font(size, kind === 'body' ? 400 : 700);
      } else if (kind === 'head') {
        this.ensure(height + 30);
      }
      if (kind !== 'body') {
        this.ctx.fillStyle = this.theme.header;
        this.ctx.fillRect(MARGIN, this.y, CONTENT_WIDTH, height);
      }
      let x = MARGIN;
      cells.forEach((cell, i) => {
        const align = columns[i]?.align ?? 'left';
        this.ctx.fillStyle = kind === 'head' ? this.theme.muted : this.theme.text;
        this.font(size, kind === 'body' ? 400 : 700);
        this.wrap(cell, x + pad, this.y + pad + size, widths[i] - pad * 2, size + 3.5, align);
        x += widths[i];
      });
      this.y += height;
      this.rule();
    };

    drawRow(
      columns.map((c) => caps(c.label)),
      'head',
    );
    rows.forEach((row) => drawRow(row, 'body'));
    if (footer) drawRow(footer, 'foot');
    this.y += 12;
    return this;
  }

  /** Signature boxes at the bottom of a document (moves to a new page if there is no room). */
  signatures(labels: string[]): this {
    const height = 70;
    this.ensure(height + 10);
    this.y = Math.max(this.y + 10, A4.height - MARGIN - FOOTER_SPACE - height);
    const gap = 18;
    const width = (CONTENT_WIDTH - gap * (labels.length - 1)) / labels.length;
    labels.forEach((label, i) => {
      const x = MARGIN + i * (width + gap);
      this.ctx.strokeStyle = this.theme.text;
      this.ctx.lineWidth = 0.8;
      this.ctx.beginPath();
      this.ctx.moveTo(x, this.y + 40);
      this.ctx.lineTo(x + width, this.y + 40);
      this.ctx.stroke();
      this.font(8.5, 600);
      this.ctx.fillStyle = this.theme.muted;
      this.ctx.fillText(label, x, this.y + 54);
    });
    this.y += height;
    return this;
  }

  /**
   * A sheet of cut-out tags (log tags, tree tags): each has a QR code on the left, a bold code
   * (e.g. LOG-2026-0101) and a few short lines. Dashed lines show where to cut. Rows continue on
   * the next page. `qr` is a canvas that already shows the code (e.g. from qrcode.react's QRCodeCanvas).
   */
  labels(items: { qr: CanvasImageSource; code: string; lines: string[] }[], columns = 2, height = 150): this {
    const width = CONTENT_WIDTH / columns;
    const pad = 12;
    for (let i = 0; i < items.length; i += columns) {
      this.ensure(height);
      items.slice(i, i + columns).forEach((item, c) => {
        const x = MARGIN + c * width;
        const ctx = this.ctx;
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = this.theme.line;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(x + 0.5, this.y + 0.5, width - 1, height - 1);
        ctx.restore();
        const size = Math.min(height - pad * 2, width * 0.42);
        ctx.imageSmoothingEnabled = false; // keep the QR modules sharp
        ctx.drawImage(item.qr, x + pad, this.y + pad, size, size);
        const textX = x + pad * 2 + size;
        const textWidth = width - size - pad * 3;
        this.font(13, 800, 'mono');
        ctx.fillStyle = this.theme.text;
        let y = this.wrap(item.code, textX, this.y + pad + 14, textWidth, 15) + 6;
        this.font(9, 500);
        for (const line of item.lines) {
          if (y > this.y + height - pad) break;
          ctx.fillStyle = this.theme.muted;
          y = this.wrap(line, textX, y + 8, textWidth, 11) + 1;
        }
      });
      this.y += height;
    }
    this.y += 10;
    return this;
  }

  /** Builds the PDF file. */
  async toBlob(): Promise<Blob> {
    const total = this.pages.length;
    this.pages.forEach((canvas, i) => this.drawFooter(canvas, i + 1, total));
    const images: PdfPageImage[] = [];
    for (const canvas of this.pages) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Could not draw the PDF page.');
      images.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
    }
    const bytes = buildPdf(images, { title: this.options.title, author: this.options.author });
    return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  }

  /** Builds the PDF and saves it as "<name>.pdf". */
  async download(name: string): Promise<void> {
    const blob = await this.toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name.endsWith('.pdf') ? name : `${name}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  // ── drawing helpers ─────────────────────────────────────────────

  private addPage() {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(A4.width * SCALE);
    canvas.height = Math.round(A4.height * SCALE);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser cannot draw PDF pages.');
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, A4.width, A4.height);
    ctx.textBaseline = 'alphabetic';
    this.pages.push(canvas);
    this.ctx = ctx;
    this.y = MARGIN;
  }

  private drawFooter(canvas: HTMLCanvasElement, page: number, total: number) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const y = A4.height - MARGIN + 6;
    ctx.save();
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.strokeStyle = this.theme.line;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y - 14);
    ctx.lineTo(MARGIN + CONTENT_WIDTH, y - 14);
    ctx.stroke();
    ctx.font = `400 8px ${this.theme.body}`;
    ctx.fillStyle = this.theme.muted;
    if (this.options.footer) ctx.fillText(this.options.footer, MARGIN, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${page} / ${total}`, MARGIN + CONTENT_WIDTH, y);
    ctx.restore();
  }

  private font(size: number, weight: number, family: 'body' | 'heading' | 'mono' = 'body') {
    this.ctx.font = `${weight} ${size}px ${this.theme[family]}`;
  }

  private rule() {
    this.ctx.fillStyle = this.theme.line;
    this.ctx.fillRect(MARGIN, this.y, CONTENT_WIDTH, 0.6);
  }

  /** Starts a new page when `height` more points would run into the footer. */
  private ensure(height: number) {
    if (this.y + height > A4.height - MARGIN - FOOTER_SPACE) this.addPage();
  }

  private lines(text: string, width: number): string[] {
    const out: string[] = [];
    for (const paragraph of String(text).split('\n')) {
      let line = '';
      for (const word of paragraph.split(/(\s+)/)) {
        const next = line + word;
        if (line && this.ctx.measureText(next.trimEnd()).width > width) {
          out.push(line.trimEnd());
          line = word.trimStart();
        } else {
          line = next;
        }
        if (this.ctx.measureText(line.trimEnd()).width > width) {
          const pieces = this.breakWord(line.trimEnd(), width);
          out.push(...pieces.slice(0, -1));
          line = pieces[pieces.length - 1];
        }
      }
      out.push(line.trimEnd());
    }
    return out;
  }

  /** Splits a word wider than the column (a long code or amount) so it never runs into the next column. */
  private breakWord(word: string, width: number): string[] {
    const graphemes =
      typeof Intl.Segmenter === 'function'
        ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word), (s) => s.segment)
        : Array.from(word);
    const out: string[] = [];
    let piece = '';
    for (const g of graphemes) {
      if (piece && this.ctx.measureText(piece + g).width > width) {
        out.push(piece);
        piece = g;
      } else {
        piece += g;
      }
    }
    out.push(piece);
    return out;
  }

  private measureLines(text: string, width: number, size: number): number {
    const saved = this.ctx.font;
    this.ctx.font = saved.replace(/\d+(\.\d+)?px/, `${size}px`);
    const count = this.lines(text, width).length;
    this.ctx.font = saved;
    return count;
  }

  /** Draws wrapped text; returns the y below the last line. */
  private wrap(
    text: string,
    x: number,
    y: number,
    width: number,
    lineHeight: number,
    align: 'left' | 'right' | 'center' = 'left',
  ) {
    const lines = this.lines(text, width);
    this.ctx.textAlign = align;
    const at = align === 'right' ? x + width : align === 'center' ? x + width / 2 : x;
    lines.forEach((line, i) => this.ctx.fillText(line, at, y + i * lineHeight));
    this.ctx.textAlign = 'left';
    return y + (lines.length - 1) * lineHeight + 4;
  }
}
