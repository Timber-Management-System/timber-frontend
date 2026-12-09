'use client';

import Link from 'next/link';

import { buttonClassName } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './status.module.css';

export default function NotFound() {
  const t = useT();
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>{t('status.notFound.title')}</h1>
      <p className={styles.text}>{t('status.notFound.text')}</p>
      <Link href="/dashboard" className={buttonClassName({ variant: 'secondary' })}>
        {t('status.notFound.back')}
      </Link>
    </div>
  );
}
