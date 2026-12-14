/**
 * WR-03 matching: which records answer a query, best first. Pure functions (no app imports) so the
 * tests run them directly.
 */
import type { SearchGroup, SearchResult } from '../types/search.types';

export const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** 0 = no match. Exact code beats code prefix, which beats a phrase anywhere, which beats loose words. */
export function score(result: SearchResult, query: string): number {
  const q = normalize(query);
  if (!q) return 0;
  const code = normalize(result.code);
  if (code === q) return 100;
  if (code.startsWith(q)) return 80;

  const text = normalize([result.code, result.title, ...result.keywords].join(' '));
  if (text.includes(q)) return code.includes(q) ? 60 : 50;

  const words = q.split(' ');
  return words.length > 1 && words.every((word) => text.includes(word)) ? 20 : 0;
}

/** The matching results, best first (then by code, so the order is stable). */
export function findMatches(results: SearchResult[], query: string): SearchResult[] {
  return results
    .map((result) => ({ result, score: score(result, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.result.code.localeCompare(b.result.code))
    .map((entry) => entry.result);
}

export function countByGroup(results: SearchResult[]): Record<SearchGroup, number> {
  const counts: Record<SearchGroup, number> = { permits: 0, trees: 0, logs: 0, trips: 0, orders: 0, customers: 0 };
  for (const result of results) counts[result.group] += 1;
  return counts;
}

/** Sections of the "All" tab, as in the wireframe. */
export const ALL_SECTIONS: { id: string; groups: SearchGroup[] }[] = [
  { id: 'permits', groups: ['permits'] },
  { id: 'treesLogs', groups: ['trees', 'logs'] },
  { id: 'tripsOrdersCustomers', groups: ['trips', 'orders', 'customers'] },
];

/** Most recent first, no duplicates (case-insensitive), at most `max`. */
export function addRecent(recent: string[], query: string, max = 6): string[] {
  const q = query.trim();
  if (!q) return recent;
  return [q, ...recent.filter((item) => normalize(item) !== normalize(q))].slice(0, max);
}
