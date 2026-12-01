const LOCALES: Record<string, string> = { en: 'en-GB', si: 'si-LK', ta: 'ta-LK' };

const options: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: process.env.NEXT_PUBLIC_TIMEZONE ?? 'Asia/Colombo',
};

/** Date and time in the active language (WR-08): en, si or ta. */
export const formatDateTime = (iso: string, locale = 'en') =>
  new Intl.DateTimeFormat(LOCALES[locale] ?? 'en-GB', options).format(new Date(iso));

export const formatNumber = (value: number, locale = 'en') => value.toLocaleString(LOCALES[locale] ?? 'en-GB');
