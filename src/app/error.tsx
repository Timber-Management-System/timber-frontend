'use client';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './status.module.css';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <div className={styles.wrap} role="alert">
      <h1 className={styles.title}>{t('status.error.title')}</h1>
      <p className={styles.text}>{t('status.error.text')}</p>
      <Button onClick={reset}>{t('status.error.retry')}</Button>
    </div>
  );
}
