/**
 * FR-43 Export Sales - zero-dependency print-to-PDF helper using a hidden offscreen iframe.
 * Renders all 14 localized CSV fields in a branded A4-landscape report with
 * on-screen KPI parity, print-safe status pills, and automatic iframe cleanup.
 */
import { formatDate } from '@/shared/lib/format';
import type { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportSaleItem } from '../../types/export-sales.types';
import {
  DOC_STATUS_TONE,
  ORDER_STATUS_TONE,
  docStatusKey,
  formatMoney,
  orderStatusKey,
} from '../status';
import { buildExportSalesPdfHtml, type PdfReportRow, type PdfTemplateModel } from './export-sales-pdf-template';
import { matchesQuickFilter } from './ExportSalesStats';

type Translate = ReturnType<typeof useT>;
type AppLocale = ReturnType<typeof useLocale>;

const PRINT_CLEANUP_TIMEOUT_MS = 60_000;
const FONT_READY_FALLBACK_MS = 400;

const LOCALE_TAGS: Record<string, string> = {
  en: 'en-GB',
  si: 'si-LK',
  ta: 'ta-LK',
};

let activeCleanup: (() => void) | null = null;

function localIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatGeneratedAt(locale: AppLocale): string {
  const tag = LOCALE_TAGS[locale] ?? locale;
  try {
    return new Intl.DateTimeFormat(tag, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
}

function buildRow(item: ExportSaleItem, t: Translate, locale: AppLocale, emptyValue: string): PdfReportRow {
  const timberSubline = [item.speciesGrade, item.container].filter(Boolean).join(' · ') || emptyValue;
  return {
    reference: item.reference || emptyValue,
    salesOrderRef: item.salesOrderRef || emptyValue,
    customerName: item.customerName || emptyValue,
    timberSubline,
    destinationCountry: item.destinationCountry || emptyValue,
    incoterm: item.incoterm || emptyValue,
    volumeM3: item.volumeM3 !== undefined ? item.volumeM3.toFixed(2) : emptyValue,
    contractValue: item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : emptyValue,
    currencyCode: item.currency || emptyValue,
    orderStatusLabel: t(orderStatusKey(item.orderStatus)),
    orderStatusTone: ORDER_STATUS_TONE[item.orderStatus],
    docStatusLabel: t(docStatusKey(item.documentStatus)),
    docStatusTone: DOC_STATUS_TONE[item.documentStatus],
    etdLabel: t('exportSales.field.etd'),
    etdValue: item.etd ? formatDate(item.etd, locale) : emptyValue,
    dispatchLabel: t('exportSales.field.dispatchDate'),
    dispatchValue: item.dispatchDate ? formatDate(item.dispatchDate, locale) : emptyValue,
  };
}

function buildTemplateModel(
  items: ExportSaleItem[],
  t: Translate,
  locale: AppLocale,
  hasActiveFilters: boolean,
): PdfTemplateModel {
  const emptyValue = t('exportSales.pdfEmptyValue');
  const dispatchedCount = items.filter((item) => matchesQuickFilter(item, 'DISPATCHED')).length;
  const blockedCount = items.filter((item) => matchesQuickFilter(item, 'BLOCKED')).length;
  const activeVolumeM3 = items
    .filter((item) => item.orderStatus !== 'CANCELLED')
    .reduce((sum, item) => sum + (item.volumeM3 ?? 0), 0);

  return {
    locale,
    brand: t('exportSales.pdfBrand'),
    brandSubtitle: t('exportSales.pdfBrandSubtitle'),
    eyebrow: t('exportSales.eyebrow'),
    title: t('exportSales.pdfReportTitle'),
    subtitle: t('exportSales.pdfReportSubtitle'),
    complianceStamp: t('exportSales.pdfComplianceStamp'),
    scopeText: t(hasActiveFilters ? 'exportSales.pdfFilteredScope' : 'exportSales.pdfAllOrdersScope'),
    countText: t('exportSales.pdfRowCount', { count: items.length }),
    generatedText: t('exportSales.pdfGeneratedAt', { date: formatGeneratedAt(locale) }),
    kpis: [
      { label: t('exportSales.stat.totalOrders'), value: String(items.length) },
      { label: t('exportSales.stat.dispatched'), value: String(dispatchedCount) },
      { label: t('exportSales.stat.pendingDocs'), value: String(blockedCount) },
      {
        label: t('exportSales.stat.totalVolume'),
        value: `${activeVolumeM3.toFixed(2)} m³`,
        sub: t('exportSales.stat.multiCurrencySub'),
      },
    ],
    headers: {
      reference: `${t('exportSales.field.reference')} / ${t('exportSales.field.salesOrder')}`,
      customer: `${t('exportSales.field.customerName')} / ${t('exportSales.field.speciesGrade')}`,
      destination: `${t('exportSales.field.destinationCountry')} / ${t('exportSales.field.incoterm')}`,
      volumeM3: t('exportSales.field.volumeM3'),
      contractValue: t('exportSales.field.contractValue'),
      orderStatus: t('exportSales.field.orderStatus'),
      documentStatus: t('exportSales.field.documentStatus'),
      schedule: t('exportSales.pdfScheduleCol'),
    },
    rows: items.map((item) => buildRow(item, t, locale, emptyValue)),
    footerLeft: t('exportSales.pdfFooterNote'),
    footerRight: `${t('exportSales.eyebrow')} · ${localIsoDate()}`,
  };
}

/** Opens the browser print-to-PDF dialog for the currently filtered export orders via a hidden iframe. */
export function exportExportSalesPdf(
  items: ExportSaleItem[],
  t: Translate,
  locale: AppLocale,
  hasActiveFilters = false,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || items.length === 0) return;

  activeCleanup?.();

  const previousTitle = document.title;
  const exportFileName = `TimberTrack-Export-Sales-${localIsoDate()}`;
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  let cleanedUp = false;
  let printStarted = false;
  let fontFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let safetyCleanupTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (fontFallbackTimer !== null) clearTimeout(fontFallbackTimer);
    if (safetyCleanupTimer !== null) clearTimeout(safetyCleanupTimer);
    if (document.title === exportFileName) {
      document.title = previousTitle;
    }
    iframe.remove();
    if (activeCleanup === cleanup) activeCleanup = null;
  };

  activeCleanup = cleanup;
  safetyCleanupTimer = setTimeout(cleanup, PRINT_CLEANUP_TIMEOUT_MS);

  const triggerPrint = () => {
    if (cleanedUp || printStarted) return;
    printStarted = true;
    const printWindow = iframe.contentWindow;
    if (!printWindow) {
      cleanup();
      return;
    }
    document.title = exportFileName;
    printWindow.addEventListener('afterprint', cleanup, { once: true });
    printWindow.focus();
    printWindow.print();
  };

  iframe.addEventListener(
    'load',
    () => {
      const fontsReady = iframe.contentDocument?.fonts?.ready;
      if (fontsReady) {
        fontFallbackTimer = setTimeout(triggerPrint, FONT_READY_FALLBACK_MS);
        void fontsReady.then(triggerPrint, triggerPrint);
      } else {
        triggerPrint();
      }
    },
    { once: true },
  );

  const model = buildTemplateModel(items, t, locale, hasActiveFilters);
  iframe.srcdoc = buildExportSalesPdfHtml(model);
  document.body.appendChild(iframe);
}