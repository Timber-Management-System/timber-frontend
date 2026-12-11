/**
 * FR-17 · "Tag logs" checks. Returns i18n keys. Only relative imports (BR-13), so `node --test`
 * runs the tests. The backend checks the same rules.
 */
import { huberVolume } from '../../../../business-rules/br-13-volume-method/index.ts';
import type { LogPiece, LogPieceValues, TagLogsFormValues } from '../types/log-tags.types';

export const MAX_LOGS = 30;
export const MIN_LOG_M = 0.5;
export const MAX_LOG_M = 20;
export const MAX_DIAMETER_CM = 400;
/** Cutting allowance: the logs may add up to a little more than the measured stem (saw kerf, tape). */
export const LENGTH_TOLERANCE_M = 0.5;
export const REASON_MIN = 10;

export interface TagLogsErrors {
  felledRecordId?: string;
  pieces?: string;
  /** Per log: { length?, diameter? } i18n keys. */
  piece?: Record<number, { length?: string; diameter?: string }>;
  values?: Record<string, string | number>;
}

export const logVolume = (length: number, diameter: number) =>
  length > 0 && diameter > 0 ? huberVolume(diameter, length) : 0;

/** Splits a stem into `count` logs of equal length (rounded down, so they never add up to more than the stem), thinner towards the top. */
export function splitStem(lengthM: number, diameterCm: number, count: number): LogPieceValues[] {
  const n = Math.max(1, Math.min(MAX_LOGS, Math.round(count) || 1));
  const each = Math.floor((lengthM / n) * 10 + 1e-9) / 10;
  return Array.from({ length: n }, (_, i) => ({
    length: String(each),
    diameter: String(Math.round(diameterCm * (n === 1 ? 1 : 1.15 - (0.3 * i) / (n - 1)))),
  }));
}

export function validateTagLogs(values: TagLogsFormValues, stemLengthM: number | null): TagLogsErrors {
  const errors: TagLogsErrors = {};
  if (!values.felledRecordId) errors.felledRecordId = 'validation.required';
  if (values.pieces.length === 0) errors.pieces = 'logTags.error.noLogs';
  if (values.pieces.length > MAX_LOGS) errors.pieces = 'logTags.error.tooMany';
  const piece: NonNullable<TagLogsErrors['piece']> = {};
  values.pieces.forEach((p, i) => {
    const length = Number(p.length);
    const diameter = Number(p.diameter);
    const e: { length?: string; diameter?: string } = {};
    if (p.length.trim() === '' || !(length >= MIN_LOG_M) || length > MAX_LOG_M) e.length = 'logTags.error.length';
    if (p.diameter.trim() === '' || !(diameter > 0) || diameter > MAX_DIAMETER_CM)
      e.diameter = 'logTags.error.diameter';
    if (e.length || e.diameter) piece[i] = e;
  });
  if (Object.keys(piece).length > 0) errors.piece = piece;
  const total = values.pieces.reduce((sum, p) => sum + (Number(p.length) || 0), 0);
  if (!errors.pieces && stemLengthM !== null && total > stemLengthM + LENGTH_TOLERANCE_M) {
    errors.pieces = 'logTags.error.totalLength';
    errors.values = { total: Math.round(total * 10) / 10, stem: stemLengthM };
  }
  return errors;
}

export const hasErrors = (errors: TagLogsErrors) =>
  Boolean(errors.felledRecordId || errors.pieces || (errors.piece && Object.keys(errors.piece).length));

export const toPieces = (values: LogPieceValues[]): LogPiece[] =>
  values.map((p) => ({ length: Number(p.length), diameter: Number(p.diameter) }));
