import type { BadgeTone } from '@/shared/components/ui/Badge';

/** The kinds of record the global search finds (tabs on S-13.6). */
export const SEARCH_GROUPS = ['permits', 'trees', 'logs', 'trips', 'orders', 'customers'] as const;
export type SearchGroup = (typeof SEARCH_GROUPS)[number];

/** A date shown in the user's chosen date format. */
export interface DateValue {
  date: string;
}

/** Part of a result's second line: plain data, or a translatable phrase such as "valid until {date}". */
export type DetailPart = string | { key: string; text: string; values?: Record<string, string | number | DateValue> };

export interface SearchResult {
  /** Unique across all groups, e.g. "permits:fp-001". */
  id: string;
  group: SearchGroup;
  /** The record's code, e.g. "PER-010". Matched first and shown in the mono font. */
  code: string;
  /** Short description after the code, e.g. "Felling permit · Teak". */
  title: string;
  detail: DetailPart[];
  /** Status code; shown as a badge with the label `search.status.<code>`. */
  status?: { code: string; tone: BadgeTone };
  /** Page that opens the record. Results the user's role may not open are hidden. */
  href: string;
  /** Other text the query may match (names, sites, linked codes). */
  keywords: string[];
}

export interface SearchIndex {
  results: SearchResult[];
  /** Groups whose data could not be loaded (the page says so instead of hiding them silently). */
  failed: SearchGroup[];
}
