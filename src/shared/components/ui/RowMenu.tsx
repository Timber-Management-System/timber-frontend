'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react';

import { Icon, type IconName } from './Icon';
import styles from './RowMenu.module.css';

export interface RowMenuItem {
  label: string;
  icon: IconName;
  onSelect: () => void;
  danger?: boolean;
}

/**
 * The ••• actions menu at the end of a table row (e.g. View, Edit, Approve, Reject).
 * Arrow keys move between items, Escape closes and returns focus to the button.
 *
 *   <RowMenu label={t('common.moreActions', { name: row.reference })} items={[
 *     { label: t('common.view'), icon: 'eye', onSelect: () => open('view', row) },
 *   ]} />
 *
 * Pass only the actions the signed-in role may use (usePermission). If the list is empty,
 * nothing is shown.
 */
export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  // Where the open menu sits on screen. It is placed against the window, not the table, so a
  // table's scroll area can never cut it off; near the bottom of the window it opens upwards.
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = place !== null;
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const close = () => setPlace(null);
  const toggle = () => {
    if (open || !button.current) return close();
    const rect = button.current.getBoundingClientRect();
    const needed = items.length * 40 + 16;
    const right = window.innerWidth - rect.right;
    setPlace(
      window.innerHeight - rect.bottom < needed && rect.top > needed
        ? { right, bottom: window.innerHeight - rect.top + 4 }
        : { right, top: rect.bottom + 4 },
    );
  };

  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setPlace(null);
    };
    // A fixed menu would drift away from its row, so it closes when the page scrolls or resizes.
    const onMove = () => setPlace(null);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open]);

  if (items.length === 0) return null;

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const entries = [...(wrap.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])];
    const index = entries.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      close();
      button.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      entries[(index + 1) % entries.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      entries[(index - 1 + entries.length) % entries.length]?.focus();
    } else if (e.key === 'Tab') {
      close();
    }
  };

  return (
    <div className={styles.wrap} ref={wrap} onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu} style={place ?? undefined}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={[styles.item, item.danger && styles.danger].filter(Boolean).join(' ')}
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
