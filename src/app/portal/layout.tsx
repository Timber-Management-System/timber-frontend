import type { ReactNode } from 'react';

import { AppShell } from '@/modules/user-access/fr-01-authentication';

/**
 * Customer portal (FR-42 / WR-09): customers see only their own orders, invoices and deliveries.
 * It uses the same shell as the staff app (side menu, top bar, sign-in check, timeout); the shell
 * shows the small customer menu instead of the staff menu when a customer is signed in.
 */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
