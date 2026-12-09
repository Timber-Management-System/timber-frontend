/**
 * Company-wide settings an administrator chooses in FR-58 (Settings → General) that change how
 * every page shows things. Today: the date format, and the company name printed on documents. Loaded once when the app opens (AppShell) and
 * again right after an administrator saves, so everyone sees dates the same way.
 */
import { USE_MOCK_API, api } from './api-client';
import { readMock } from './mock-store';

export const DATE_FORMATS = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

const CACHE_KEY = 'tt-date-format';
const DEFAULT_FORMAT: DateFormat = 'dd/MM/yyyy';

const isDateFormat = (value: unknown): value is DateFormat => (DATE_FORMATS as readonly unknown[]).includes(value);

function cached(): DateFormat {
  if (typeof window === 'undefined') return DEFAULT_FORMAT;
  try {
    const value = window.localStorage.getItem(CACHE_KEY);
    return isDateFormat(value) ? value : DEFAULT_FORMAT;
  } catch {
    return DEFAULT_FORMAT;
  }
}

let dateFormat: DateFormat | null = null;
let companyName = '';

/** The company name from Settings → General, for printed documents ('' until settings load). */
export function getCompanyName(): string {
  return companyName;
}

/** The date format chosen by the administrator (dd/MM/yyyy until one is chosen). */
export function getDateFormat(): DateFormat {
  if (!dateFormat) dateFormat = cached();
  return dateFormat;
}

/** Use these settings from now on (and remember them for the next visit on this device). */
export function applySystemSettings(settings: { dateFormat?: string; companyName?: string }): void {
  if (typeof settings.companyName === 'string') companyName = settings.companyName.trim();
  if (!isDateFormat(settings.dateFormat)) return;
  dateFormat = settings.dateFormat;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, settings.dateFormat);
  } catch {
    // Private mode: the setting still applies until the page is closed.
  }
  window.dispatchEvent(new Event('tt:settings'));
}

/** Reads the company settings (GET /settings/general) and applies them. Never throws. */
export async function loadSystemSettings(): Promise<void> {
  try {
    const general = USE_MOCK_API
      ? readMock<{ dateFormat?: string; companyName?: string } | null>('fr58-general', () => null)
      : await api.get<{ dateFormat?: string; companyName?: string }>('/settings/general', { cache: 'no-store' });
    if (general) applySystemSettings(general);
  } catch {
    // Keep the cached / default format: a failed settings call must not block the app.
  }
}
