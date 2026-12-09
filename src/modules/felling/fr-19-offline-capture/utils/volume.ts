/**
 * Volume calculated on the device (wireframe: "same formula as server").
 *
 * BR-13 says one method (Smalian or Huber) is set in master data; until that setting exists this
 * uses Huber, over bark (BR-15):   V = g² / (4π) × L     (g = girth in metres, L = length in metres)
 * TODO: read the method from master data (FR-57 / BR-13) and confirm it with the backend before release.
 *
 * The server always recalculates; the device value only helps the field team and the offline quota check.
 */
export const VOLUME_METHOD = 'HUBER';
export const VOLUME_BASIS = 'OVER_BARK';

/** Volume in m³, rounded to 3 decimals. Returns null when the inputs are not usable yet. */
export function huberVolumeM3(girthCm: number, lengthM: number): number | null {
  if (!Number.isFinite(girthCm) || !Number.isFinite(lengthM) || girthCm <= 0 || lengthM <= 0) return null;
  const girthM = girthCm / 100;
  return Math.round(((girthM * girthM) / (4 * Math.PI)) * lengthM * 1000) / 1000;
}

/** Parses a typed number ("142", " 18.5 "); returns NaN for anything else. */
export function toNumber(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? Number.NaN : Number(trimmed);
}
