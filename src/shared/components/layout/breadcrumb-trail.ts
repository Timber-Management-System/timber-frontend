import type { NavGroup, Translate } from './Sidebar';

export interface Crumb {
  label: string;
  href?: string;
}

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/**
 * Home / Section / Page for a path, from the sidebar menu (so labels match the menu and are
 * translated the same way). Deeper paths (a record under a page) link back to the page. The section
 * links to its first page (the one the menu opens first), unless that is the page being shown.
 * Returns [] on the home page itself.
 */
export function trailFor(pathname: string, groups: NavGroup[], t: Translate, home: string): Crumb[] {
  if (pathname === home) return [];
  const homeCrumb: Crumb = { label: t('nav.home', 'Home'), href: home };
  let best: { crumbs: Crumb[]; length: number } | null = null;
  const consider = (href: string, crumbs: Crumb[]) => {
    if (under(pathname, href) && (!best || href.length > best.length)) best = { crumbs, length: href.length };
  };

  for (const group of groups) {
    for (const item of group.items) {
      const itemLabel = t(`nav.${item.id}.label`, item.label);
      const firstPage = item.children?.[0]?.href;
      if (item.href && item.href !== home) consider(item.href, [{ label: itemLabel, href: item.href }]);
      for (const child of item.children ?? []) {
        const section: Crumb =
          firstPage && firstPage !== pathname ? { label: itemLabel, href: firstPage } : { label: itemLabel };
        consider(child.href, [section, { label: t(`nav.${child.id}.label`, child.label), href: child.href }]);
      }
    }
  }
  if (best) return [homeCrumb, ...(best as { crumbs: Crumb[] }).crumbs];

  // A section hub with no menu entry of its own (e.g. /reports): name the section.
  const first = `/${pathname.split('/')[1] ?? ''}`;
  for (const group of groups) {
    for (const item of group.items) {
      if (item.children?.some((child) => under(child.href, first))) {
        return [homeCrumb, { label: t(`nav.${item.id}.label`, item.label) }];
      }
    }
  }
  return [homeCrumb];
}
