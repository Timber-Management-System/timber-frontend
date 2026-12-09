/**
 * FR-43 Export Sales - branded A4-landscape HTML/CSS template for print-to-PDF export.
 * Aligned 1:1 with src/styles/tokens/{typography,colors}.css & src/styles/fonts.ts.
 * Zero hardcoded hex, rgb(), or named colors; all dynamic text is HTML-escaped.
 */
import type { BadgeTone } from '@/shared/components/ui/Badge';

const BODY_FALLBACK = "'Inter', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif";
const HEAD_FALLBACK = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif";
const MONO_FALLBACK = "'JetBrains Mono', ui-monospace, SFMono-Regular, Consolas, monospace";
const SINHALA_FALLBACK = "'Iskoola Pota', 'Noto Sans Sinhala', 'Nirmala UI', sans-serif";
const TAMIL_FALLBACK = "'Noto Sans Tamil', 'Latha', 'Nirmala UI', sans-serif";

const PILL_CLASS: Record<BadgeTone, string> = {
  ok: 'pill pill-ok',
  warn: 'pill pill-warn',
  crit: 'pill pill-crit',
  neutral: 'pill pill-neutral',
};

export interface PdfKpiItem {
  label: string;
  value: string;
  sub?: string;
}

export interface PdfReportRow {
  reference: string;
  salesOrderRef: string;
  customerName: string;
  timberSubline: string;
  destinationCountry: string;
  incoterm: string;
  volumeM3: string;
  contractValue: string;
  currencyCode: string;
  orderStatusLabel: string;
  orderStatusTone: BadgeTone;
  docStatusLabel: string;
  docStatusTone: BadgeTone;
  etdLabel: string;
  etdValue: string;
  dispatchLabel: string;
  dispatchValue: string;
}

export interface PdfTemplateModel {
  locale: string;
  brand: string;
  brandSubtitle: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  complianceStamp: string;
  scopeText: string;
  countText: string;
  generatedText: string;
  kpis: PdfKpiItem[];
  headers: {
    reference: string;
    customer: string;
    destination: string;
    volumeM3: string;
    contractValue: string;
    orderStatus: string;
    documentStatus: string;
    schedule: string;
  };
  rows: PdfReportRow[];
  footerLeft: string;
  footerRight: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeCss(value: string, fallback: string): string {
  return value.trim().replace(/[<>{};]/g, '') || fallback;
}

function readThemeTokens(): Record<string, string> {
  const styles = window.getComputedStyle(document.body);
  const read = (token: string, fallback: string) => sanitizeCss(styles.getPropertyValue(token), fallback);

  return {
    green900: read('--tt-green-900', 'CanvasText'),
    green700: read('--tt-green-700', 'CanvasText'),
    green400: read('--tt-green-400', 'currentColor'),
    amber500: read('--tt-amber-500', 'currentColor'),
    sidebarText: read('--tt-sidebar-text', 'Canvas'),
    sidebarLabel: read('--tt-sidebar-label', 'Canvas'),
    onPrimary: read('--tt-text-on-primary', 'Canvas'),
    textPrimary: read('--tt-text-primary', 'CanvasText'),
    textSecondary: read('--tt-text-secondary', 'CanvasText'),
    textMuted: read('--tt-text-muted', 'GrayText'),
    textLink: read('--tt-text-link', 'CanvasText'),
    borderDefault: read('--tt-border-default', 'GrayText'),
    divider: read('--tt-divider', 'GrayText'),
    surfacePrint: read('--tt-surface-print', 'Canvas'),
    surfaceHeader: read('--tt-surface-header', 'Canvas'),
    surfaceSubtle: read('--tt-surface-subtle', 'Canvas'),
    okBg: read('--ok-bg', 'Canvas'),
    okFg: read('--ok-fg', 'CanvasText'),
    warnBg: read('--warn-bg', 'Canvas'),
    warnFg: read('--warn-fg', 'CanvasText'),
    warnLine: read('--warn-line', 'currentColor'),
    critBg: read('--crit-bg', 'Canvas'),
    critFg: read('--crit-fg', 'CanvasText'),
    critLine: read('--crit-line', 'currentColor'),
    fontBody: read('--font-body', BODY_FALLBACK),
    fontHead: read('--font-heading', HEAD_FALLBACK),
    fontMono: read('--font-mono', MONO_FALLBACK),
    fontSinhala: read('--font-sinhala', SINHALA_FALLBACK),
    fontTamil: read('--font-tamil', TAMIL_FALLBACK),
    leadingBase: read('--leading-base', '1.5'),
  };
}

function collectFontFaceCss(): string {
  const rules: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const base = sheet.href || document.baseURI;
      for (const rule of Array.from(sheet.cssRules)) {
        if (rule.type !== CSSRule.FONT_FACE_RULE) continue;
        const resolved = rule.cssText.replace(
          /url\((['"]?)(?!data:|https?:|blob:)([^'")]+)\1\)/gi,
          (_, quote: string, rel: string) => {
            try {
              return `url(${quote}${new URL(rel, base).href}${quote})`;
            } catch {
              return `url(${quote}${rel}${quote})`;
            }
          },
        );
        rules.push(resolved);
      }
    } catch {
      // Ignore cross-origin stylesheets that restrict cssRules access.
    }
  }
  return rules.join('\n');
}

export function buildExportSalesPdfHtml(m: PdfTemplateModel): string {
  const tk = readThemeTokens();
  const fontFaceCss = collectFontFaceCss();

  const kpisHtml = m.kpis
    .map(
      (k) => `<div class="kpi">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-value font-heading">${escapeHtml(k.value)}</div>
        ${k.sub ? `<div class="kpi-sub">${escapeHtml(k.sub)}</div>` : ''}
      </div>`,
    )
    .join('');

  const rowsHtml = m.rows
    .map(
      (r) => `<tr>
        <td><div class="ref">${escapeHtml(r.reference)}</div><div class="sub-mono">${escapeHtml(r.salesOrderRef)}</div></td>
        <td><div class="strong">${escapeHtml(r.customerName)}</div><div class="sub">${escapeHtml(r.timberSubline)}</div></td>
        <td><div class="strong">${escapeHtml(r.destinationCountry)}</div><div class="sub-mono">${escapeHtml(r.incoterm)}</div></td>
        <td class="num">${escapeHtml(r.volumeM3)}</td>
        <td class="num"><div class="strong">${escapeHtml(r.contractValue)}</div><div class="sub-mono">${escapeHtml(r.currencyCode)}</div></td>
        <td><span class="${PILL_CLASS[r.orderStatusTone]}">${escapeHtml(r.orderStatusLabel)}</span></td>
        <td><span class="${PILL_CLASS[r.docStatusTone]}">${escapeHtml(r.docStatusLabel)}</span></td>
        <td class="dates">
          <div class="date-row"><span class="date-key">${escapeHtml(r.etdLabel)}:</span> ${escapeHtml(r.etdValue)}</div>
          <div class="date-row date-sub"><span class="date-key">${escapeHtml(r.dispatchLabel)}:</span> ${escapeHtml(r.dispatchValue)}</div>
        </td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(m.locale)}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(m.title)}</title>
  <style>
    ${fontFaceCss}
    :root {
      --g9: ${tk.green900}; --g7: ${tk.green700}; --amb: ${tk.amber500};
      --st: ${tk.sidebarText}; --sl: ${tk.sidebarLabel}; --op: ${tk.onPrimary};
      --t1: ${tk.textPrimary}; --t2: ${tk.textSecondary}; --tm: ${tk.textMuted}; --tl: ${tk.textLink};
      --bd: ${tk.borderDefault}; --dv: ${tk.divider};
      --sp: ${tk.surfacePrint}; --sh: ${tk.surfaceHeader}; --ss: ${tk.surfaceSubtle};
      --okb: ${tk.okBg}; --okf: ${tk.okFg}; --okl: ${tk.green400};
      --wb: ${tk.warnBg}; --wf: ${tk.warnFg}; --wl: ${tk.warnLine};
      --cb: ${tk.critBg}; --cf: ${tk.critFg}; --cl: ${tk.critLine};
      --fb: ${tk.fontBody}; --fh: ${tk.fontHead}; --fm: ${tk.fontMono};
      --fsi: ${tk.fontSinhala}; --fta: ${tk.fontTamil}; --lb: ${tk.leadingBase};
    }
    @page { size: A4 landscape; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html { font-family: var(--fb); }
    body { margin: 0; padding: 10mm 12mm; background: var(--sp); color: var(--t1); font-size: 9.5px; line-height: var(--lb); }
    h1, .font-heading { font-family: var(--fh); }
    :lang(si) { font-family: var(--fb), var(--fsi); line-height: 1.65; }
    :lang(si) :is(h1, .font-heading) { font-family: var(--fh), var(--fsi); }
    :lang(ta) { font-family: var(--fb), var(--fta); line-height: 1.65; }
    :lang(ta) :is(h1, .font-heading) { font-family: var(--fh), var(--fta); }
    :lang(si) :is(h1, .brand, .kpi-label, .col-row th),
    :lang(ta) :is(h1, .brand, .kpi-label, .col-row th) { letter-spacing: 0; }
    .banner {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: 12px 16px; margin-bottom: 10px; border-radius: 8px; border-bottom: 3px solid var(--amb);
      background: linear-gradient(135deg, var(--g9) 0%, var(--g7) 100%); color: var(--op);
    }
    .brand { font-size: 16px; font-weight: 700; letter-spacing: 0.3px; }
    .brand-sub { margin-top: 2px; color: var(--sl); font-size: 8.5px; }
    .banner-meta { text-align: right; color: var(--st); font-size: 8.5px; font-variant-numeric: tabular-nums; }
    .banner-meta strong { font-weight: 600; }
    .title-bar {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding: 9px 14px; margin-bottom: 10px; border: 1px solid var(--bd); border-left: 4px solid var(--g9);
      border-radius: 7px; background: var(--sh);
    }
    .title-bar h1 { margin: 0 0 2px; font-size: 13px; font-weight: 700; color: var(--g9); letter-spacing: 0.2px; }
    .title-bar p { margin: 0; font-size: 9px; color: var(--t2); }
    .stamp { padding: 3px 10px; border-radius: 999px; border: 1px solid var(--okl); background: var(--okb); color: var(--okf); font-size: 8.5px; font-weight: 600; white-space: nowrap; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-bottom: 4px; }
    .kpi { padding: 7px 10px; border: 1px solid var(--bd); border-radius: 6px; background: var(--ss); }
    .kpi-label { color: var(--tm); font-size: 7.5px; font-weight: 600; letter-spacing: 0.35px; text-transform: uppercase; }
    .kpi-value { margin-top: 2px; color: var(--g9); font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .kpi-sub { margin-top: 1px; color: var(--tm); font-size: 7.5px; }
    table { width: 100%; table-layout: fixed; border-collapse: collapse; }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    .spacer th, .spacer td { height: 5mm; padding: 0; border: 0; background: transparent; }
    .col-row th {
      padding: 6px 7px; background: var(--g9); color: var(--op); border-bottom: 2px solid var(--amb);
      font-size: 7.5px; font-weight: 600; letter-spacing: 0.35px; text-transform: uppercase; text-align: left;
    }
    tbody td { padding: 6px 7px; border-bottom: 1px solid var(--dv); vertical-align: middle; word-break: break-word; overflow-wrap: anywhere; }
    tbody td:first-child { border-left: 1px solid var(--bd); }
    tbody td:last-child { border-right: 1px solid var(--bd); }
    tbody tr:last-child td { border-bottom: 1px solid var(--bd); }
    tbody tr:nth-child(even) td { background: var(--ss); }
    .ref { color: var(--tl); font-family: var(--fm); font-size: 9px; font-weight: 600; }
    .strong { color: var(--t1); font-weight: 600; }
    .sub, .sub-mono { margin-top: 2px; color: var(--tm); font-size: 8px; }
    .sub-mono { font-family: var(--fm); }
    .num { font-family: var(--fm); font-size: 9px; font-variant-numeric: tabular-nums; text-align: right; }
    .col-row th.num { text-align: right; }
    .pill { display: inline-block; max-width: 100%; padding: 2px 7px; border-radius: 999px; border: 1px solid var(--bd); font-size: 7.8px; font-weight: 600; line-height: 1.3; }
    .pill-ok { background: var(--okb); color: var(--okf); border-color: var(--okl); }
    .pill-warn { background: var(--wb); color: var(--wf); border-color: var(--wl); }
    .pill-crit { background: var(--cb); color: var(--cf); border-color: var(--cl); }
    .pill-neutral { background: var(--sh); color: var(--t2); border-color: var(--bd); }
    .dates { font-size: 8.2px; font-variant-numeric: tabular-nums; }
    .date-row { white-space: nowrap; }
    .date-sub { margin-top: 2px; color: var(--tm); font-size: 7.8px; }
    .date-key { color: var(--tm); font-weight: 600; }
    .doc-footer {
      display: flex; justify-content: space-between; gap: 12px; margin-top: 4px; padding-top: 6px;
      border-top: 1px solid var(--bd); color: var(--tm); font-size: 8px;
      break-inside: avoid; page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <header class="banner">
    <div>
      <div class="brand font-heading">${escapeHtml(m.brand)}</div>
      <div class="brand-sub">${escapeHtml(m.brandSubtitle)}</div>
    </div>
    <div class="banner-meta">
      <div><strong>${escapeHtml(m.scopeText)}</strong> · ${escapeHtml(m.countText)}</div>
      <div>${escapeHtml(m.generatedText)}</div>
    </div>
  </header>

  <div class="title-bar">
    <div>
      <h1>${escapeHtml(m.title)}</h1>
      <p>${escapeHtml(m.subtitle)}</p>
    </div>
    <span class="stamp">${escapeHtml(m.complianceStamp)}</span>
  </div>

  <section class="kpi-grid">${kpisHtml}</section>

  <table>
    <colgroup>
      <col style="width:11%" /><col style="width:22%" /><col style="width:13%" /><col style="width:8%" />
      <col style="width:12%" /><col style="width:11%" /><col style="width:9%" /><col style="width:14%" />
    </colgroup>
    <thead>
      <tr class="spacer" aria-hidden="true"><th colspan="8"></th></tr>
      <tr class="col-row">
        <th scope="col">${escapeHtml(m.headers.reference)}</th>
        <th scope="col">${escapeHtml(m.headers.customer)}</th>
        <th scope="col">${escapeHtml(m.headers.destination)}</th>
        <th scope="col" class="num">${escapeHtml(m.headers.volumeM3)}</th>
        <th scope="col" class="num">${escapeHtml(m.headers.contractValue)}</th>
        <th scope="col">${escapeHtml(m.headers.orderStatus)}</th>
        <th scope="col">${escapeHtml(m.headers.documentStatus)}</th>
        <th scope="col">${escapeHtml(m.headers.schedule)}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot><tr class="spacer" aria-hidden="true"><td colspan="8"></td></tr></tfoot>
  </table>

  <footer class="doc-footer">
    <span>${escapeHtml(m.footerLeft)}</span>
    <span>${escapeHtml(m.footerRight)}</span>
  </footer>
</body>
</html>`;
}