/**
 * Shared settings for every FR-18 API file.
 *
 * The backend contract (docs/api/) is not published yet, so USE_MOCK is on and every endpoint path in
 * this folder is a placeholder. Replace them with the real paths before turning USE_MOCK off.
 */
export const USE_MOCK = true; // TODO: set to false when the backend endpoints exist

/** Simulated network delay for mock calls, so loading states are visible. */
export const mockDelay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

/** Next id + reference for a mock store, e.g. nextMockReference(store, 'LAB') → { id: '8', reference: 'LAB-0008' }. */
export function nextMockReference(store: { id: string }[], prefix: string): { id: string; reference: string } {
  const n = store.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
  return { id: String(n), reference: `${prefix}-${String(n).padStart(4, '0')}` };
}
