import type { MovementStatus, MovementType, StockLine, StockMovement, Tone } from './types';

export const MOVEMENT_TYPES: MovementType[] = ['receive', 'transfer', 'issue', 'adjust', 'scrap'];

export const round = (n: number) => Math.round(n * 1000) / 1000;
export const availableM3 = (i: StockLine) => round(i.onHandM3 - i.reservedM3);
export const fmt = (n: number) => n.toFixed(2);

/** Signed effect on stock, used for display. */
export function signedQty(m: Pick<StockMovement, 'type' | 'qtyM3' | 'direction'>) {
  if (m.type === 'receive') return m.qtyM3;
  if (m.type === 'adjust') return m.direction === 'decrease' ? -m.qtyM3 : m.qtyM3;
  if (m.type === 'transfer') return 0;
  return -m.qtyM3;
}

export const TONE_BY_STATUS: Record<MovementStatus, Tone> = {
  posted: 'ok',
  pending: 'warn',
  blocked: 'crit',
  rejected: 'neutral',
};

const dt = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Colombo',
});
export const fmtDate = (iso: string) => dt.format(new Date(iso));

/** Download rows as a CSV file (opens correctly in Excel). */
export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
