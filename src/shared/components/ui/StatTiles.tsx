import type { ReactNode } from 'react';

import styles from './StatTiles.module.css';

/**
 * Row of summary numbers at the top of a list or report (wireframes: "Active licences 3").
 * A tile with `onClick` filters the list below; `active` marks the filter in use (aria-pressed).
 *
 *   <StatTiles label={t('ui.summary')} tiles={[
 *     { id: 'active', label: t('x.kpi.active'), value: 12 },
 *     { id: 'blocked', label: t('x.kpi.blocked'), value: 2, tone: 'crit', onClick: () => setStatus('BLOCKED') },
 *   ]} />
 */
export interface StatTile {
  id: string;
  label: string;
  value: ReactNode;
  /** Small line under the value, e.g. "LKR 1.2M overdue". */
  hint?: ReactNode;
  tone?: 'neutral' | 'ok' | 'warn' | 'crit';
  onClick?: () => void;
  active?: boolean;
}

export function StatTiles({ tiles, label }: { tiles: StatTile[]; label: string }) {
  return (
    <ul className={styles.tiles} aria-label={label}>
      {tiles.map((tile) => {
        const body = (
          <>
            <span className={styles.label}>{tile.label}</span>
            <span className={styles.value}>{tile.value}</span>
            {tile.hint && <span className={styles.hint}>{tile.hint}</span>}
          </>
        );
        const className = [styles.tile, styles[tile.tone ?? 'neutral'], tile.active ? styles.active : '']
          .filter(Boolean)
          .join(' ');
        return (
          <li key={tile.id}>
            {tile.onClick ? (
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
