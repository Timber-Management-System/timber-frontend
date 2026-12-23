import type { Area, PermissionSet } from '@/shared/lib/auth/permissions';

import { SEARCH_GROUPS, type SearchGroup } from '../types/search.types.ts';

/** The permission area a search group belongs to. Same mapping as the page menu. */
export const GROUP_AREA: Record<SearchGroup, Area> = {
  permits: 'licences-permits',
  trees: 'trees-felling',
  logs: 'trees-felling',
  trips: 'transport',
  orders: 'customers-sales',
  customers: 'customers-sales',
};

type Permissions = PermissionSet | string[] | undefined;

/** True when the signed-in user has READ permission for the group's area. */
export function canReadGroup(permissions: Permissions, group: SearchGroup): boolean {
  const area = GROUP_AREA[group];
  if (Array.isArray(permissions)) {
    return permissions.includes(`${area.toUpperCase().replace(/-/g, '_')}:READ`);
  }
  return Boolean(permissions?.[area]?.includes('R'));
}

/** The groups the user may search. Empty when the user has no searchable area. */
export function allowedGroups(permissions: Permissions): SearchGroup[] {
  return SEARCH_GROUPS.filter((group) => canReadGroup(permissions, group));
}
