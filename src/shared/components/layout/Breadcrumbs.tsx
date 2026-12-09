'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import styles from './Breadcrumbs.module.css';
import { trailFor, type Crumb } from './breadcrumb-trail';
import type { NavGroup, Translate } from './Sidebar';

export type { Crumb } from './breadcrumb-trail';

interface BreadcrumbContextValue {
  setExtra: (crumbs: Crumb[] | null) => void;
}

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null);

/**
 * One breadcrumb line on every signed-in page, built from the sidebar menu: Home / Section / Page.
 * Pages add deeper levels (a record's name) through <PageHeader breadcrumb={…}>; levels after the
 * first two are appended here, so a page never shows two breadcrumb lines.
 */
export function BreadcrumbProvider({
  groups,
  t,
  home,
  children,
}: {
  groups: NavGroup[];
  t: Translate;
  /** Where "Home" goes: the dashboard for staff, the portal for customers. */
  home: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [extra, setExtra] = useState<{ path: string; crumbs: Crumb[] } | null>(null);
  const context = useMemo<BreadcrumbContextValue>(
    () => ({ setExtra: (crumbs) => setExtra(crumbs ? { path: window.location.pathname, crumbs } : null) }),
    [],
  );
  const pageExtra = extra && extra.path === pathname ? extra.crumbs : [];
  const trail = trailFor(pathname, groups, t, home);
  const crumbs = trail.length ? [...trail, ...pageExtra] : [];

  return (
    <BreadcrumbContext.Provider value={context}>
      {crumbs.length > 1 && (
        <nav className={styles.bar} aria-label={t('nav.breadcrumb', 'Breadcrumb')}>
          <ol className={styles.crumbs}>
            {crumbs.map((crumb, i) => {
              const last = i === crumbs.length - 1;
              return (
                <li key={`${crumb.label}-${i}`}>
                  {crumb.href && !last ? (
                    <Link href={crumb.href}>{crumb.label}</Link>
                  ) : (
                    <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      {children}
    </BreadcrumbContext.Provider>
  );
}

/** True inside the app shell, where the shell draws the breadcrumb line. */
export function useBreadcrumbExtra(crumbs: Crumb[] | undefined): boolean {
  const context = useContext(BreadcrumbContext);
  const key = JSON.stringify(crumbs?.slice(2) ?? []);
  useEffect(() => {
    if (!context) return;
    const extra = JSON.parse(key) as Crumb[];
    context.setExtra(extra.length ? extra : null);
    return () => context.setExtra(null);
  }, [context, key]);
  return Boolean(context);
}
