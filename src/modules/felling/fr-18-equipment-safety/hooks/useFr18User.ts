'use client';

/**
 * The signed-in user for FR-18, from the login session (FR-01).
 * `user` is null while the session loads. To try another role, sign in as one of the demo accounts
 * in src/shared/lib/mock/users.mock.ts.
 */
import { useMemo } from 'react';

import { useSession } from '@/shared/lib/auth/SessionProvider';
import { can, type PermissionSet } from '@/shared/lib/auth/permissions';

import type { Fr18Access, Fr18User } from '../types/user.types';

/** FR-18 records belong to the "trees-felling" area of the permission matrix (proposal §12). */
const FELLING_AREA = 'trees-felling';

function accessFrom(permissions: PermissionSet | undefined): Fr18Access {
  return {
    C: can(permissions, FELLING_AREA, 'C'),
    R: can(permissions, FELLING_AREA, 'R'),
    U: can(permissions, FELLING_AREA, 'U'),
    A: can(permissions, FELLING_AREA, 'A'),
  };
}

export function useFr18User(): { user: Fr18User | null; loading: boolean } {
  const { user, loading } = useSession();

  return useMemo(
    () => ({ loading, user: user ? { name: user.fullName, access: accessFrom(user.permissions) } : null }),
    [user, loading],
  );
}
