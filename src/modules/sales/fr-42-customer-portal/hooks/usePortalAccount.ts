'use client';

import { useCallback, useEffect, useState } from 'react';

import { isPortalRole } from '@/shared/config/navigation';
import { useSession } from '@/shared/lib/auth/SessionProvider';

import { loadPortalAccount } from '../api/portal.api';
import type { PortalAccount } from '../utils/portal';

/**
 * The signed-in customer's account. Staff (any non-customer role) get `staff: true` and no data:
 * the portal is the customer's own view; staff manage access at /sales/customer-portal.
 */
export function usePortalAccount() {
  const { user } = useSession();
  const email = user?.email ?? '';
  const staff = Boolean(user) && !isPortalRole(user?.role);
  const [data, setData] = useState<PortalAccount | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!email || staff) return;
    let cancelled = false;
    loadPortalAccount(email)
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [email, staff, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, staff, email, loading: !staff && !data && !error, reload };
}
