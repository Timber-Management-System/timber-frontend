'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

import { Icon } from '@/shared/components/ui/Icon';

import type { SidebarUser, Translate } from './Sidebar';
import styles from './Topbar.module.css';

/**
 * Top bar of every logged-in page (wireframes S-01.4 / S-01.5):
 * global search with page jump (WR-03) · online status (WR-05) · language (WR-08) · notifications (FR-56) · account.
 * Text comes in through `t`, and the language switch through `languageSwitcher`, so this shared
 * component never imports a module.
 */
export interface TopbarUser extends SidebarUser {
  /** Site / team, shown in the account menu header. */
  site?: string;
}

/** A page the search panel can jump to (the role's menu pages, already translated). */
export interface TopbarPage {
  id: string;
  label: string;
  href: string;
  /** Menu section, shown under the page name ("Licence & Permit"). */
  section?: string;
}

export interface TopbarProps {
  user: TopbarUser | null;
  t: Translate;
  languageSwitcher?: ReactNode;
  /** The bell + notification panel (NotificationCenter). Falls back to a plain link. */
  notifications?: ReactNode;
  /** Pages the user may open. Typing in the search lists the matching ones. */
  pages?: TopbarPage[];
  /** Ids of `pages` shown as quick links while the search box is empty. */
  quickLinks?: string[];
  /** Staff only: global search (WR-03). Hidden in the customer portal. Default true. */
  showSearch?: boolean;
  /** Staff only: the bell and notification panel (FR-56). Hidden in the customer portal. Default true. */
  showNotifications?: boolean;
  onSignOut: () => void;
}

const MAX_MATCHES = 6;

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

/** Pages whose name or section contains every word typed. */
function matchPages(pages: TopbarPage[], query: string): TopbarPage[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return pages
    .filter((p) => {
      const text = `${p.label} ${p.section ?? ''}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .slice(0, MAX_MATCHES);
}

export function Topbar({
  user,
  t,
  languageSwitcher,
  notifications,
  pages = [],
  quickLinks = [],
  showSearch = true,
  showNotifications = true,
  onSignOut,
}: TopbarProps) {
  const router = useRouter();
  const online = useOnline();
  const [query, setQuery] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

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

  // A soft shadow once the page has scrolled, so the bar reads as sitting above the content.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Phone: when the search bar expands, put the cursor in the input.
  useEffect(() => {
    if (mobileOpen) document.getElementById('global-search')?.focus();
  }, [mobileOpen]);

  const matches = matchPages(pages, query);
  const quick = quickLinks.map((id) => pages.find((p) => p.id === id)).filter((p): p is TopbarPage => Boolean(p));

  function go(href: string) {
    setPanelOpen(false);
    setMobileOpen(false);
    setQuery('');
    (document.activeElement as HTMLElement | null)?.blur();
    router.push(href);
  }

  // Enter opens the first matching page; with no match it goes to the full search.
  function search(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (matches[0]) go(matches[0].href);
    else go(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  }

  // Arrow keys move between the input and the panel's links.
  function onPanelKeys(e: ReactKeyboardEvent<HTMLElement>) {
    if (e.key === 'Escape') {
      setPanelOpen(false);
      setMobileOpen(false);
      document.getElementById('global-search')?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []);
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % items.length : i <= 0 ? -1 : i - 1;
    if (next < 0) document.getElementById('global-search')?.focus();
    else items[next].focus();
  }

  const showPanel = panelOpen && (query.trim() ? true : quick.length > 0);

  return (
    <header
      className={styles.bar}
      data-scrolled={scrolled || undefined}
      data-search-open={mobileOpen || undefined}
    >
      {showSearch ? (
        <>
          <form
            className={styles.search}
            data-open={mobileOpen || undefined}
            role="search"
            onSubmit={search}
            onFocus={() => setPanelOpen(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setPanelOpen(false);
                setMobileOpen(false);
              }
            }}
            onKeyDown={onPanelKeys}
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
              onChange={(e) => {
                setQuery(e.target.value);
                setPanelOpen(true);
              }}
              aria-keyshortcuts="Control+K"
              aria-controls={showPanel ? 'global-search-panel' : undefined}
              autoComplete="off"
            />
            <kbd className={styles.kbd} aria-hidden="true">
              Ctrl K
            </kbd>
            <button type="button" className={styles.searchClose} onClick={() => setMobileOpen(false)}>
              {t('topbar.cancel', 'Cancel')}
            </button>

            {showPanel && (
              <div id="global-search-panel" ref={panelRef} className={styles.searchPanel}>
                {query.trim() ? (
                  <>
                    {matches.length > 0 && (
                      <>
                        <p className={styles.panelLabel}>{t('topbar.pages', 'Pages')}</p>
                        <ul className={styles.results}>
                          {matches.map((p, i) => (
                            <li key={p.id}>
                              <Link href={p.href} className={styles.resultRow} onClick={() => go(p.href)}>
                                <Icon name="arrowUpRight" size={16} className={styles.resultIcon} />
                                <span className={styles.resultText}>
                                  <b>{p.label}</b>
                                  {p.section && <small>{p.section}</small>}
                                </span>
                                {i === 0 && (
                                  <kbd className={styles.enterKey} aria-hidden="true">
                                    Enter
                                  </kbd>
                                )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <Link
                      href={`/search?q=${encodeURIComponent(query.trim())}`}
                      className={[styles.resultRow, styles.searchAll].join(' ')}
                      onClick={() => {
                        setPanelOpen(false);
                        setMobileOpen(false);
                      }}
                    >
                      <Icon name="search" size={16} className={styles.resultIcon} />
                      <span className={styles.resultText}>
                        <b>{t('topbar.searchFor', 'Search records for "{q}"').replace('{q}', query.trim())}</b>
                      </span>
                      {matches.length === 0 && (
                        <kbd className={styles.enterKey} aria-hidden="true">
                          Enter
                        </kbd>
                      )}
                    </Link>
                  </>
                ) : (
                  <>
                    <p className={styles.panelLabel}>{t('topbar.quickLinks', 'Quick links')}</p>
                    <div className={styles.chips}>
                      {quick.map((p) => (
                        <Link key={p.id} href={p.href} className={styles.chip} onClick={() => go(p.href)}>
                          {p.label}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </form>
          <button
            type="button"
            className={styles.searchMobile}
            aria-label={t('topbar.search', 'Search')}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <Icon name="search" size={18} />
          </button>
        </>
      ) : (
        <div className={styles.search} aria-hidden="true" />
      )}

      <div className={styles.right}>
        {/* Online is a dot on the avatar; offline stays a visible pill so nobody misses it (WR-05). */}
        {online ? (
          <span className="sr-only" role="status">
            {t('topbar.online', 'Online')}
          </span>
        ) : (
          <span className={[styles.status, styles.offline].join(' ')} role="status">
            <span className={styles.dot} aria-hidden="true" />
            {t('topbar.offline', 'Offline')}
          </span>
        )}
        {languageSwitcher}
        {showNotifications &&
          (notifications ?? (
            <Link
              href="/audit-admin/notifications"
              className={styles.iconButton}
              aria-label={t('topbar.notifications', 'Notifications')}
            >
              <Icon name="bell" size={18} />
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
        list[e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length].focus();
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
          aria-hidden="true"
        >
          {user.initials}
        </span>
        <span className={styles.who}>
          <b>{user.name}</b>
          <small>{user.role}</small>
        </span>
        <Icon name="chevronDown" size={16} className={styles.accountChevron} />
      </button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu} aria-label={user.name}>
          <div className={styles.menuHead}>
            <span className={styles.avatar} aria-hidden="true">
              {user.initials}
            </span>
            <span>
              <b>{user.name}</b>
              <small>{user.site ? `${user.role} · ${user.site}` : user.role}</small>
            </span>
          </div>
          <Link href="/user-access/profile" role="menuitem" className={styles.menuItem} onClick={() => setOpen(false)}>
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