import type { ReactNode } from 'react';

import { BackToSite } from '@/site';

import styles from './layout.module.css';

/** Login, password reset and MFA pages (FR-01): centred card, no sidebar, a link back to the website. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className={styles.main}>
      <BackToSite />
      {children}
    </main>
  );
}
