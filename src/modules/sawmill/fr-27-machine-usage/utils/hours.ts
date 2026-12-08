import type { DowntimeRecord, MachineSession } from '../types';

const HOUR_MS = 3_600_000;

function overlapMs(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

export function recordHours(d: DowntimeRecord): number {
  return (
    (new Date(d.endAt).getTime() - new Date(d.startAt).getTime()) / HOUR_MS
  );
}

/** Downtime hours of the same machine that fall inside the session. */
export function downtimeHours(
  session: MachineSession,
  downtime: DowntimeRecord[],
  now: number = Date.now(),
): number {
  const start = new Date(session.startAt).getTime();
  const end = session.endAt ? new Date(session.endAt).getTime() : now;
  const ms = downtime
    .filter((d: DowntimeRecord) => d.machineId === session.machineId)
    .reduce(
      (sum: number, d: DowntimeRecord) =>
        sum +
        overlapMs(
          start,
          end,
          new Date(d.startAt).getTime(),
          new Date(d.endAt).getTime(),
        ),
      0,
    );
  return ms / HOUR_MS;
}

/** Hours = (end - start) - downtime. Returns null while the session runs. */
export function sessionHours(
  session: MachineSession,
  downtime: DowntimeRecord[],
): number | null {
  if (!session.endAt) return null;
  const total =
    (new Date(session.endAt).getTime() - new Date(session.startAt).getTime()) /
    HOUR_MS;
  return Math.max(0, total - downtimeHours(session, downtime));
}

export const formatHours = (n: number): string => `${n.toFixed(1)} h`;

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number): string => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${pad(h)}:${pad(m)}:${pad(total % 60)}`;
}