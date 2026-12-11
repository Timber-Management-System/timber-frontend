import Link from 'next/link';
import type { ReactNode } from 'react';

import { Icon, type IconName } from './Icon';
import { iconFor } from './iconFor';
import { Meter } from './Meter';
import styles from './StatTiles.module.css';

/**
 * Row of summary numbers at the top of a list or report (wireframes: "Active licences 3").
 * Each tile shows a related icon (pass `icon` to choose it, `false` for none).
 * Optional parts, top to bottom: `subtitle` (under the label, e.g. "This month"), `value` with a
 * `unit` ("m³", "L", "h"), a `progress` bar (the shared Meter: quota or storage used) and a `hint`.
 * A tile with `onClick` filters the list below; `active` marks the filter in use (aria-pressed).
 * A tile with `href` opens the page behind the number (dashboards).
 *
 *   <StatTiles label={t('ui.summary')} tiles={[
 *     { id: 'active', label: t('x.kpi.active'), value: 12 },
 *     { id: 'blocked', label: t('x.kpi.blocked'), value: 2, tone: 'crit', onClick: () => setStatus('BLOCKED') },
 *     { id: 'quota', label: t('x.kpi.quota'), value: 84.5, unit: 'm³', progress: { value: 35.5, max: 120, label: t('x.kpi.quotaUsed') } },
 *   ]} />
 */
export interface StatTile {
  id: string;
  label: string;
  /** Short line under the label that says what the number covers, e.g. "This month". */
  subtitle?: ReactNode;
  value: ReactNode;
  /** Unit after the value, in smaller text: "m³", "L", "h", "days". */
  unit?: ReactNode;
  /** A bar under the value (green, amber from `warnAt`, red from `critAt` percent), with its percentage. */
  progress?: {
    value: number;
    max?: number;
    /** Accessible name, e.g. "Quota used". */
    label: string;
    valueText?: string;
    warnAt?: number;
    critAt?: number;
    /** A high value is good (e.g. yield). */
    invert?: boolean;
  };
  /** Small line under the value, e.g. "LKR 1.2M overdue". */
  hint?: ReactNode;
  tone?: 'neutral' | 'ok' | 'warn' | 'crit';
  onClick?: () => void;
  active?: boolean;
  /** Page that explains this number; the whole tile becomes a link. */
  href?: string;
  /** Icon in the corner. Defaults to one that matches the tile's id / label (see iconFor). */
  icon?: IconName | false;
}

export function StatTiles({ tiles, label }: { tiles: StatTile[]; label: string }) {
  return (
    <ul className={styles.tiles} aria-label={label}>
      {tiles.map((tile) => {
        const body = (
          <>
            <span className={styles.top}>
              <span className={styles.heading}>
                <span className={styles.label}>{tile.label}</span>
                {tile.subtitle && <span className={styles.subtitle}>{tile.subtitle}</span>}
              </span>
              {tile.icon !== false && (
                <span className={[styles.icon, styles[`icon_${tile.tone ?? 'neutral'}`]].join(' ')} aria-hidden="true">
                  <Icon name={tile.icon || iconFor(tile.id, tile.label)} size={18} />
                </span>
              )}
            </span>
            <span className={styles.value}>
              {tile.value}
              {tile.unit && <span className={styles.unit}>{tile.unit}</span>}
            </span>
            {tile.progress && (
              <span className={styles.progress}>
                <Meter {...tile.progress} />
              </span>
            )}
            {tile.hint && <span className={styles.hint}>{tile.hint}</span>}
          </>
        );
        const className = [styles.tile, styles[tile.tone ?? 'neutral'], tile.active ? styles.active : '']
          .filter(Boolean)
          .join(' ');
        return (
          <li key={tile.id}>
            {tile.href ? (
              <Link href={tile.href} className={[className, styles.link].join(' ')}>
                {body}
              </Link>
            ) : tile.onClick ? (
              <button type="button" className={className} onClick={tile.onClick} aria-pressed={Boolean(tile.active)}>
                {body}
              </button>
            ) : (
              <div className={className}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
