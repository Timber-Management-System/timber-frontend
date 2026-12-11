'use client';

import Link from 'next/link';

import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './site.module.css';

export function SiteFooter() {
  const t = useT();
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <span className={styles.brandMark} aria-hidden="true">
            <Icon name="leaf" size={18} />
          </span>
          <span>
            <strong>TimberTrack</strong>
            <small>{t('site.footer.tagline')}</small>
          </span>
        </div>
        <nav className={styles.footerNav} aria-label={t('site.footer.navAria')}>
          <Link href="/#features">{t('site.nav.features')}</Link>
          <Link href="/#flow">{t('site.nav.flow')}</Link>
          <Link href="/contact">{t('site.nav.contact')}</Link>
          <Link href="/login">{t('site.signIn')}</Link>
        </nav>
        <p className={styles.footerNote}>{t('site.footer.demo')}</p>
      </div>
    </footer>
  );
}
