import { intlLocale } from '@/shared/lib/format';

/** "4,120.50" - cubic metres with 2 to 3 decimals, in the UI language's number style. */
export function formatM3(value: number, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(
    value,
  );
}

/** Colour band for the quota bar: green under 70 %, amber 70-89 %, red 90 % and above. */
export function quotaTone(percent: number): 'ok' | 'warn' | 'crit' {
  if (percent >= 90) return 'crit';
  if (percent >= 70) return 'warn';
  return 'ok';
}
