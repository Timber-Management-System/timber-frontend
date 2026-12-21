/**
 * FR-01 roles & permissions (S-01.7, S-18.1). Mock mode stores changes in the browser.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type { PermissionSet } from '@/shared/lib/auth/permissions';
import type { RoleKey } from '@/shared/lib/auth/roles';
import { MockApiError, mockDelay } from '@/shared/lib/mock-store';
import { readMockRoles, writeMockRoles } from '@/shared/lib/mock/roles.mock';
import { readMockUsers } from '@/shared/lib/mock/users.mock';

import type { NewRoleInput, RoleSummary } from '../types/auth.types';

import { type BackendRole, type BackendRolePermission, toPermissionRows, toRoleSummary } from './role-mapper';

/** Backend FR-01 / FR-02 roles (timber-backend useraccess/fr02_user_management RoleController). */
const ENDPOINT = '/roles';

/** Role code → backend id, from the last list. The screens use the code as the role's id. */
const roleIds = new Map<string, number>();

async function roleIdOf(code: RoleKey): Promise<number> {
  if (!roleIds.has(code)) await listRoles();
  const id = roleIds.get(code);
  if (id === undefined) throw new Error(`Role ${code} not found`);
  return id;
}

export async function listRoles(): Promise<RoleSummary[]> {
  if (!USE_MOCK_API) {
    const roles = (await api.list<BackendRole>(ENDPOINT)).filter((r) => r.active !== false);
    roles.forEach((r) => roleIds.set(r.code, r.id));
    const permissions = await Promise.all(
      roles.map((r) => api.get<BackendRolePermission[]>(`${ENDPOINT}/${r.id}/permissions`)),
    );
    return roles.map((r, i) => toRoleSummary(r, permissions[i]));
  }

  await mockDelay(250);
  const users = readMockUsers();
  return readMockRoles().map((r) => ({
    ...r,
    userCount: users.filter((u) => u.role === r.id && u.status !== 'DEACTIVATED').length,
  }));
}

export async function saveRolePermissions(id: RoleKey, permissions: PermissionSet): Promise<void> {
  if (!USE_MOCK_API) {
    await api.put<unknown>(`${ENDPOINT}/${await roleIdOf(id)}/permissions`, toPermissionRows(permissions));
    return;
  }

  await mockDelay();
  writeMockRoles(readMockRoles().map((r) => (r.id === id ? { ...r, permissions } : r)));
}

function slug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function createRole(input: NewRoleInput): Promise<RoleKey> {
  if (!USE_MOCK_API) {
    const created = await api.post<BackendRole>(ENDPOINT, {
      name: input.name.trim(),
      description: input.description.trim(),
      mfaRequired: input.mfaRequired,
      copyFrom: input.copyFrom || undefined,
    });
    roleIds.set(created.code, created.id);
    return created.code as RoleKey;
  }

  await mockDelay();
  const roles = readMockRoles();
  const id = `custom-${slug(input.name)}` as RoleKey;
  if (roles.some((r) => r.id === id || r.label.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new MockApiError('ROLE_EXISTS', 409);
  }
  const source = roles.find((r) => r.id === input.copyFrom);
  roles.push({
    id,
    label: input.name.trim(),
    description: input.description.trim(),
    mfaRequired: input.mfaRequired,
    builtIn: false,
    external: false,
    permissions: { ...(source?.permissions ?? {}) },
  });
  writeMockRoles(roles);
  return id;
}
