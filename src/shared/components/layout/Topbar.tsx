'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';

import { Icon } from '@/shared/components/ui/Icon';

import type { SidebarUser, Translate } from './Sidebar';
import styles from './Topbar.module.css';

/**
 * Top bar of every logged-in page (wireframes S-01.4 / S-01.5):
 * global search (WR-03) · online status (WR-05) · language (WR-08) · notifications (FR-56) · account.
 * Text comes in through `t`, and the language switch through `languageSwitcher`, so this shared
 * component never imports a module.
 */
export interface TopbarUser extends SidebarUser {
  /** Site / team, shown in the account menu header. */
  site?: string;
}

export interface TopbarProps {
  user: TopbarUser | null;
  t: Translate;
  languageSwitcher?: ReactNode;
  /** The bell + notification panel (NotificationCenter). Falls back to a plain link. */
  notifications?: ReactNode;
  /** Unread count shown as a badge on the fallback bell (ignored when `notifications` is given). */
  unreadCount?: number;
  /** Staff only: global search (WR-03). Hidden in the customer portal. Default true. */
  showSearch?: boolean;
  /** Staff only: the bell and notification panel (FR-56). Hidden in the customer portal. Default true. */
  showNotifications?: boolean;
  onSignOut: () => void;
}

const QUICK_SEARCH = [
  { key: 'logs', fallback: 'Logs' },
  { key: 'permits', fallback: 'Permits' },
  { key: 'customers', fallback: 'Customers' },
  { key: 'orders', fallback: 'Orders' },
];

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function Topbar({
  user,
  t,
  languageSwitcher,
  notifications,
  unreadCount = 0,
  showSearch = true,
  showNotifications = true,
  onSignOut,
}: TopbarProps) {
  const router = useRouter();
  const online = useOnline();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Ctrl+K / Cmd+K jumps to the global search (as in the wireframes and Option B).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Stronger shadow once the page (or the main scroll area) has scrolled.
  useEffect(() => {
    const onScroll = (e: Event) => {
      const y = e.target instanceof Element ? e.target.scrollTop : window.scrollY;
      setScrolled(y > 4);
    };
    document.addEventListener('scroll', onScroll, true);
    return () => document.removeEventListener('scroll', onScroll, true);
  }, []);

  function go(q: string) {
    const value = q.trim();
    setSearchOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : '/search');
  }

  function search(e: FormEvent) {
    e.preventDefault();
    go(query);
  }

  const notificationsLabel =
    unreadCount > 0
      ? `${t('topbar.notifications', 'Notifications')} (${unreadCount})`
      : t('topbar.notifications', 'Notifications');

  return (
    <header className={styles.bar} data-scrolled={scrolled || undefined}>
      {showSearch ? (
        <>
          <form
            className={styles.search}
            role="search"
            onSubmit={search}
            onFocus={() => setSearchOpen(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSearchOpen(false);
            }}
          >
            <Icon name="search" size={16} className={styles.searchIcon} />
            <label className="sr-only" htmlFor="global-search">
              {t('topbar.search', 'Search')}
            </label>
            <input
              id="global-search"
              type="search"
              className={styles.searchInput}
              placeholder={t('topbar.searchPlaceholder', 'Search logs, permits, customers, orders…')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur();
              }}
              aria-keyshortcuts="Control+K"
              autoComplete="off"
            />
            <kbd className={styles.kbd} aria-hidden="true">
              Ctrl K
            </kbd>

            {searchOpen && (
              // mouseDown preventDefault keeps focus in the input while clicking the panel
              <div className={styles.searchPanel} onMouseDown={(e) => e.preventDefault()}>
                {query.trim() ? (
                  <button type="submit" className={styles.searchRow}>
                    <Icon name="search" size={16} />
                    <span className={styles.searchRowText}>
                      {t('topbar.searchFor', 'Search for')} <b>“{query.trim()}”</b>
                    </span>
                    <kbd className={styles.enterKey}>Enter</kbd>
                  </button>
                ) : (
                  <>
                    <p className={styles.panelLabel}>{t('topbar.quickSearch', 'Quick search')}</p>
                    <div className={styles.chips}>
                      {QUICK_SEARCH.map((item) => {
                        const label = t(`topbar.quick.${item.key}`, item.fallback);
                        return (
                          <button key={item.key} type="button" className={styles.chip} onClick={() => go(label)}>
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </form>

          <Link href="/search" className={styles.searchMobile} aria-label={t('topbar.search', 'Search')}>
            <Icon name="search" size={18} />
          </Link>
        </>
      ) : (
        <div className={styles.search} aria-hidden="true" />
      )}

      <div className={styles.right}>
        {/* Screen-reader only: the visible online state lives on the avatar dot */}
        <span className="sr-only" role="status">
          {online ? t('topbar.online', 'Online') : t('topbar.offline', 'Offline')}
        </span>

        {languageSwitcher && <div className={styles.cluster}>{languageSwitcher}</div>}

        {showNotifications &&
          (notifications ? (
            <div className={styles.bellSlot}>{notifications}</div>
          ) : (
            <Link href="/audit-admin/notifications" className={styles.iconButton} aria-label={notificationsLabel}>
              <Icon name="bell" size={18} />
              {unreadCount > 0 && (
                <span className={styles.badge} aria-hidden="true">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          ))}

        {user && (
          <>
            <span className={styles.divider} aria-hidden="true" />
            <AccountMenu user={user} t={t} online={online} onSignOut={onSignOut} />
          </>
        )}
      </div>
    </header>
  );
}

function AccountMenu({
  user,
  t,
  online,
  onSignOut,
}: {
  user: TopbarUser;
  t: Translate;
  online: boolean;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const items = () => Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    items()[0]?.focus();

    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const list = items();
        if (!list.length) return;
        e.preventDefault();
        const i = list.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
        list[next].focus();
      }
    };

    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={styles.account} ref={wrap}>
      <button
        ref={trigger}
        type="button"
        className={styles.accountButton}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <span
          className={[styles.avatar, styles.avatarLive, !online && styles.avatarOffline].filter(Boolean).join(' ')}
          title={online ? t('topbar.online', 'Online') : t('topbar.offline', 'Offline')}
          aria-hidden="true"
        >
          {user.initials}
        </span>

        <span className={styles.who}>
          <b>{user.name}</b>
          <small>{user.role}</small>
        </span>

        <Icon
          name="chevronDown"
          size={16}
          className={[styles.accountChevron, open ? styles.chevronOpen : ''].join(' ')}
        />
      </button>

      {open && (
        <div id={menuId} role="menu" className={styles.menu} aria-label={user.name}>
          <div className={styles.menuHead}>
            <span className={styles.avatar} aria-hidden="true">
              {user.initials}
            </span>

            <span className={styles.menuWho}>
              <b>{user.name}</b>
              <small>{user.site ?? user.role}</small>
              {user.site && <em className={styles.roleChip}>{user.role}</em>}
            </span>
          </div>

          <Link
            href="/user-access/profile"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => setOpen(false)}
          >
            <Icon name="user" size={16} />
            {t('topbar.profile', 'My profile')}
          </Link>

          <Link
            href="/user-access/profile#notifications"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => setOpen(false)}
          >
            <Icon name="bell" size={16} />
            {t('topbar.notificationPrefs', 'Notification preferences')}
          </Link>

          <div className={styles.menuSep} role="separator" />

          <button
            type="button"
            role="menuitem"
            className={[styles.menuItem, styles.danger].join(' ')}
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <Icon name="logout" size={16} />
            {t('topbar.signOut', 'Sign out')}
          </button>
        </div>
      )}
    </div>
  );
}