/**
 * FR-01 roles: the backend's role and permission rows (GET /roles, GET /roles/{id}/permissions) and the RoleSummary
 * the Roles & permissions screen uses. Pure, with relative imports only, so `npm test` can load it.
 */
import { AREAS, type PermissionSet } from '../../../../shared/lib/auth/permissions.ts';
import type { RoleKey } from '../../../../shared/lib/auth/roles.ts';
import type { RoleSummary } from '../types/auth.types.ts';

export interface BackendRole {
  id: number;
  code: string;
  name?: string;
  description?: string;
  isSystem?: boolean;
  active?: boolean;
  mfaRequired?: boolean;
  external?: boolean;
  userCount?: number;
}

export interface BackendRolePermission {
  area: string;
  canCreate?: boolean;
  canRead?: boolean;
  canUpdate?: boolean;
  canApprove?: boolean;
}

/** 'trees-felling' ↔ 'TREES_FELLING'. */
export const toBackendArea = (area: string) => area.toUpperCase().replace(/-/g, '_');
export const fromBackendArea = (area: string) => area.toLowerCase().replace(/_/g, '-');

/** Permission rows → { 'trees-felling': 'CRUA', ... }; an area with nothing ticked is left out. */
export function toPermissionSet(rows: BackendRolePermission[]): PermissionSet {
  const set: Record<string, string> = {};
  for (const r of rows) {
    const actions = `${r.canCreate ? 'C' : ''}${r.canRead ? 'R' : ''}${r.canUpdate ? 'U' : ''}${r.canApprove ? 'A' : ''}`;
    const area = fromBackendArea(r.area);
    if (actions && (AREAS as readonly string[]).includes(area)) set[area] = actions;
  }
  return set as PermissionSet;
}

/** { 'trees-felling': 'CRU' } → one row per area (every area, so cleared ones are switched off too). */
export function toPermissionRows(set: PermissionSet): Required<BackendRolePermission>[] {
  return AREAS.map((area) => {
    const actions = set[area] ?? '';
    return {
      area: toBackendArea(area),
      canCreate: actions.includes('C'),
      canRead: actions.includes('R'),
      canUpdate: actions.includes('U'),
      canApprove: actions.includes('A'),
    };
  });
}

export function toRoleSummary(role: BackendRole, permissions: BackendRolePermission[]): RoleSummary {
  return {
    id: role.code as RoleKey,
    label: role.name ?? role.code,
    description: role.description ?? '',
    mfaRequired: Boolean(role.mfaRequired),
    builtIn: Boolean(role.isSystem),
    external: Boolean(role.external),
    userCount: role.userCount ?? 0,
    permissions: toPermissionSet(permissions),
  };
}
