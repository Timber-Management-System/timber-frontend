import type { ReactNode } from 'react';

import { SiteShell } from '@/site';

/** Public company website (WR-10, optional). Code lives in src/site/. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return <SiteShell>{children}</SiteShell>;
}
