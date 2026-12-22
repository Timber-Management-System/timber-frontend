/**
 * Shared settings for every FR-18 API file.
 *
 * USE_MOCK follows NEXT_PUBLIC_USE_MOCK_API, like the rest of the app. With it off, the API files call the
 * backend's FR-18 endpoints (/api/v1/felling/equipment-usage, /labour-records, /safety-incidents) and map the
 * answers with ./backend-mappers.ts.
 */
import { USE_MOCK_API } from '@/shared/lib/api-client';

export const USE_MOCK = USE_MOCK_API;

/** Simulated network delay for mock calls, so loading states are visible. */
export const mockDelay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/** Next id + reference for a mock store, e.g. nextMockReference(store, 'LAB') → { id: '8', reference: 'LAB-0008' }. */
export function nextMockReference(store: { id: string }[], prefix: string): { id: string; reference: string } {
  const n = store.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
  return { id: String(n), reference: `${prefix}-${String(n).padStart(4, '0')}` };
}
