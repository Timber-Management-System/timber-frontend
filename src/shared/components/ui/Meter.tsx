import styles from './Meter.module.css';

/**
 * Horizontal usage bar (quota used, credit used, utilisation). The colour follows the value:
 * green below `warnAt`, amber from `warnAt`, red from `critAt` (percent of max). Pass `invert` when
 * a HIGH value is good (e.g. yield %). The number is always printed too, so colour is never the only signal.
 */
export function Meter({
  value,
  max = 100,
  label,
  valueText,
  warnAt = 80,
  critAt = 100,
  invert = false,
}: {
  value: number;
  max?: number;
  /** Accessible name, e.g. "Quota used for FP-2026-001". */
  label: string;
  /** Visible text, e.g. "80 %" (defaults to the percentage). */
  valueText?: string;
  warnAt?: number;
  critAt?: number;
  invert?: boolean;
}) {
  const raw = max > 0 ? (value / max) * 100 : value > 0 ? 100 : 0;
  const width = Math.max(0, Math.min(100, raw));
  let tone: 'ok' | 'warn' | 'crit';
  if (invert) tone = raw <= critAt ? 'crit' : raw <= warnAt ? 'warn' : 'ok';
  else tone = raw >= critAt ? 'crit' : raw >= warnAt ? 'warn' : 'ok';
  const text = valueText ?? `${Math.round(raw)}%`;
  return (
    <div className={styles.meter}>
      <div
        className={styles.track}
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={text}
      >
        <span className={[styles.fill, styles[tone]].join(' ')} style={{ width: `${width}%` }} />
      </div>
      <span className={styles.text}>{text}</span>
    </div>
  );
}
