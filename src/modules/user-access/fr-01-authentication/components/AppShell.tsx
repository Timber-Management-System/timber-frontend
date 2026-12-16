'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { BreadcrumbProvider } from '@/shared/components/layout/Breadcrumbs';
import { NotificationCenter } from '@/shared/components/layout/NotificationCenter';
import { Sidebar } from '@/shared/components/layout/Sidebar';
import { Topbar, type TopbarPage } from '@/shared/components/layout/Topbar';
import { SessionProvider, useSession, type SignOutReason } from '@/shared/lib/auth/SessionProvider';
import { initialsOf } from '@/shared/lib/auth/session';
import { loadSystemSettings } from '@/shared/lib/system-settings';
import { filterNavigation, isPortalRole, NAVIGATION, PORTAL_NAVIGATION } from '@/shared/config/navigation';
import { getMenuCounts } from '@/shared/lib/notifications.api';
import { getLiveMenuCounts } from '@/web-requirements/wr-02-role-dashboards';
import { LanguageSwitcher, useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';

import { getCurrentUser, logout } from '../api/auth.api';

import styles from './AppShell.module.css';
import { RouteGuard } from './RouteGuard';
import { SessionTimeoutDialog } from './SessionTimeoutDialog';
import { useRoleLabel } from './useRoleLabel';

/** Shown as chips while the top-bar search is empty; pages the role cannot open are skipped. */
const QUICK_LINKS = ['licence.felling-permit', 'felling.log-tags', 'sales.customers', 'sales.quotations-orders'];

/**
 * The signed-in part of the app (FR-01): session, role-filtered sidebar, top bar,
 * access check on every page and the inactivity timeout. Used by src/app/(app)/layout.tsx.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();

  const onSignedOut = useCallback(
    (reason: SignOutReason) => {
      if (reason === 'noSession') {
        // Clear a stale cookie first, or src/proxy.ts would send the user straight back here.
        const here = window.location.pathname + window.location.search;
        void logout()
          .catch(() => undefined)
          .finally(() => router.replace(`/login?next=${encodeURIComponent(here)}`));
      } else {
        router.replace(`/login?reason=${reason}`);
      }
    },
    [router],
  );

  return (
    <SessionProvider loadUser={getCurrentUser} endSession={logout} onSignedOut={onSignedOut}>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const t = useT();
  const tOr = useTranslateOr();
  const { user, signOut } = useSession();
  const roleLabel = useRoleLabel(user?.role);
  const [menuCounts, setMenuCounts] = useState<Record<string, number>>({});

  const pathname = usePathname();

  // Company settings (FR-58: date format) apply to every page, so load them before showing one.
  // When an administrator changes them, the language provider re-draws the pages (WR-08).
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    void loadSystemSettings().finally(() => {
      if (active) setSettingsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Counts on the sidebar menu (e.g. Approval queue), as in the Option B example. They are loaded
  // again on every page change, so approving a tree lowers the number at once. Live numbers from
  // the finished modules (WR-02) replace the sample ones.
  const portal = isPortalRole(user?.role);
  useEffect(() => {
    if (!user || portal) return; // customers have no staff counts
    let active = true;
    Promise.all([getMenuCounts(user.role), getLiveMenuCounts()])
      .then(([sample, live]) => {
        if (active) setMenuCounts({ ...sample, ...live });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, portal, pathname]);

  // Customers get their own small menu; staff get the menu their role may open.
  const groups = useMemo(
    () => (portal ? PORTAL_NAVIGATION : filterNavigation(NAVIGATION, user?.permissions)),
    [portal, user?.permissions],
  );
  // Every page in that menu, translated, for the top bar's "jump to page" search.
  const pages = useMemo<TopbarPage[]>(() => {
    const name = (id: string, fallback: string) => tOr(`nav.${id}.label`, fallback);
    return groups.flatMap((g) =>
      g.items.flatMap((item) =>
        item.children?.length
          ? item.children.map((c) => ({
              id: c.id,
              label: name(c.id, c.label),
              href: c.href,
              section: name(item.id, item.label),
            }))
          : item.href
            ? [{ id: item.id, label: name(item.id, item.label), href: item.href }]
            : [],
      ),
    );
  }, [groups, tOr]);
  const shellUser = user
    ? { name: user.fullName, role: roleLabel, initials: initialsOf(user.fullName), site: user.siteTeam }
    : null;
  const onTimeout = useCallback(() => void signOut('timeout'), [signOut]);

  return (
    <div className={`${styles.shell} ${pathname === '/reports/sales-receivables' ? styles.printSalesReport : ''}`}>
      <div className={styles.sidebar}>
        <Sidebar groups={groups} user={shellUser ?? undefined} badges={menuCounts} t={tOr} />
      </div>
      <div className={styles.main}>
        <div className={styles.topbar}>
          <Topbar
            user={shellUser}
            t={tOr}
            languageSwitcher={<LanguageSwitcher />}
            notifications={<NotificationCenter t={t} />}
            pages={pages}
            quickLinks={QUICK_LINKS}
            showSearch={!portal}
            showNotifications={!portal}
            onSignOut={() => void signOut('signedOut')}
          />
        </div>
        <main className={styles.content} id="main-content">
          <BreadcrumbProvider groups={groups} t={tOr} home={portal ? '/portal' : '/dashboard'}>
            <RouteGuard>{settingsLoaded ? children : null}</RouteGuard>
          </BreadcrumbProvider>
        </main>
      </div>
      {user && <SessionTimeoutDialog onTimeout={onTimeout} />}
    </div>
  );
}
