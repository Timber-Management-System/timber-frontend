'use client';

import Link from 'next/link';

import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './site.module.css';

/** Link from the sign-in pages back to the public website (WR-10). */
export function BackToSite() {
  const t = useT();
  return (
    <Link href="/" className={styles.backToSite}>
      <Icon name="arrowLeft" size={16} />
      {t('site.backToSite')}
    </Link>
  );
}
