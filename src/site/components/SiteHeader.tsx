'use client';

import Link from 'next/link';

import { buttonClassName } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { LanguageSwitcher, useT } from '@/web-requirements/wr-08-multi-language';

import styles from './site.module.css';

/** Public website header (WR-10): brand, page links, language and the way into the app. */
export function SiteHeader() {
  const t = useT();
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand} aria-label={t('site.homeAria')}>
          <span className={styles.brandMark} aria-hidden="true">
            <Icon name="leaf" size={20} />
          </span>
          <span className={styles.brandText}>
            <strong>TimberTrack</strong>
            <small>{t('nav.brand.tagline')}</small>
          </span>
        </Link>

        <nav className={styles.headerNav} aria-label={t('site.navAria')}>
          <Link href="/#features">{t('site.nav.features')}</Link>
          <Link href="/#flow">{t('site.nav.flow')}</Link>
          <Link href="/contact">{t('site.nav.contact')}</Link>
        </nav>

        <div className={styles.headerActions}>
          <LanguageSwitcher />
          <Link href="/login" className={buttonClassName({ variant: 'primary', size: 'sm' })}>
            {t('site.signIn')}
          </Link>
        </div>
      </div>
    </header>
  );
}
