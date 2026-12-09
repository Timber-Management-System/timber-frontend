/**
 * Date and number formatting that follows the UI language (WR-08) and Sri Lankan conventions
 * (Asia/Colombo, dd/MM/yyyy). Use these instead of formatting by hand.
 */
const TIME_ZONE = process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Colombo';

/** Intl locale for a UI language: Sinhala / Tamil as used in Sri Lanka. */
export function intlLocale(locale: string): string {
  // en-GB, not en-LK: browsers without en-LK data fall back to US month/day order (12/31/2026).
  return locale === 'si' ? 'si-LK' : locale === 'ta' ? 'ta-LK' : 'en-GB';
}

export function formatTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

/** Whole days between two dates in Colombo time (0 = same day). */
function daysAgo(iso: string, now = new Date()): number {
  const day = (d: Date) => new Date(d.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })).getTime();
  return Math.round((day(now) - day(new Date(iso))) / 86_400_000);
}

/**
 * "Today 08:42", "Yesterday", "3 days ago" (S-01.5 Last login).
 * `today` / `yesterday` are already-translated words.
 */
export function formatLastSeen(iso: string, locale: string, words: { today: string; yesterday: string }): string {
  const days = daysAgo(iso);
  if (days <= 0) return `${words.today} ${formatTime(iso, locale)}`;
  if (days === 1) return words.yesterday;
  return new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' }).format(-days, 'day');
}

/** Plain number in the UI language, e.g. 12,345.5 (`digits` = max decimals, default 2). */
export function formatNumber(value: number, locale: string, digits = 2): string {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: digits }).format(value);
}

/** Sri Lankan rupees with 2 decimals: "LKR 1,250,000.00" (`compact` gives "LKR 1.3M" for KPI tiles). */
export function formatLkr(amount: number, locale: string, options: { compact?: boolean } = {}): string {
  const number = new Intl.NumberFormat(intlLocale(locale), {
    notation: options.compact ? 'compact' : 'standard',
    minimumFractionDigits: options.compact ? 0 : 2,
    maximumFractionDigits: options.compact ? 1 : 2,
  }).format(amount);
  return `LKR ${number}`;
}

/** Cubic metres to the litre: "12.345 m³". */
export function formatM3(value: number, locale: string): string {
  return `${formatNumber(value, locale, 3)} m³`;
}

/** Percentage with one decimal: "82.5%". */
export function formatPercent(value: number, locale: string): string {
  return `${formatNumber(value, locale, 1)}%`;
}
