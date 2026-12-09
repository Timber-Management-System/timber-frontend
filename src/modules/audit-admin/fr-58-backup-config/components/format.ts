import { formatDate as formatSharedDate, formatTime, intlLocale } from '@/shared/lib/format';

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

const activeLocale = () => (typeof document !== 'undefined' && document.documentElement.lang) || 'en';

export const formatDate = (iso: string) => formatSharedDate(iso, activeLocale());

export const formatDateTime = (iso: string) => `${formatDate(iso)}, ${formatTime(iso, activeLocale())}`;

const numberFormats = new Map<string, Intl.NumberFormat>();

export function formatBytes(bytes: number): string {
  if (bytes < 1) return '0 B';

  const locale = intlLocale(activeLocale());
  let format = numberFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    numberFormats.set(locale, format);
  }

  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), UNITS.length - 1);
  return `${format.format(bytes / 1024 ** power)} ${UNITS[power]}`;
}