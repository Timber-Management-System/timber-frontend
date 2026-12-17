'use client';

import Link from 'next/link';

import { buttonClassName } from '@/shared/components/ui/Button';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './site.module.css';

const FEATURES: { id: string; icon: IconName }[] = [
  { id: 'permits', icon: 'file' },
  { id: 'felling', icon: 'axe' },
  { id: 'transport', icon: 'truck' },
  { id: 'sawmill', icon: 'factory' },
  { id: 'inventory', icon: 'box' },
  { id: 'sales', icon: 'cart' },
];

const FLOW: { id: string; icon: IconName }[] = [
  { id: 'felling', icon: 'tree' },
  { id: 'transport', icon: 'truck' },
  { id: 'sawmill', icon: 'factory' },
  { id: 'product', icon: 'box' },
  { id: 'sales', icon: 'cart' },
];

/** The sample trace on the hero: one log followed back to its permit (made-up demo codes). */
const TRACE = [
  { code: 'PER-010', id: 'permit' },
  { code: 'TREE-025', id: 'tree' },
  { code: 'LOG-001', id: 'log' },
  { code: 'TRP-014', id: 'trip' },
  { code: 'SO-118', id: 'order' },
];

const POINTS: { id: string; icon: IconName }[] = [
  { id: 'offline', icon: 'wifiOff' },
  { id: 'languages', icon: 'globe' },
  { id: 'roles', icon: 'shield' },
  { id: 'audit', icon: 'clipboard' },
];

/** Public home page (WR-10): what TimberTrack does, and the way in to sign in. */
export function HomePage() {
  const t = useT();
  return (
    <>
      <section className={styles.hero} aria-labelledby="site-hero-title">
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>{t('site.hero.eyebrow')}</p>
            <h1 id="site-hero-title" className={styles.heroTitle}>
              {t('site.hero.title')}
            </h1>
            <p className={styles.heroLead}>{t('site.hero.lead')}</p>
            <div className={styles.heroActions}>
              <Link href="/login" className={buttonClassName({ variant: 'primary', size: 'lg' })}>
                {t('site.hero.signIn')}
                <Icon name="arrowUpRight" size={16} />
              </Link>
              <Link href="/#flow" className={styles.heroLink}>
                {t('site.hero.how')}
              </Link>
            </div>
          </div>

          <figure className={styles.trace} aria-labelledby="site-trace-title">
            <figcaption id="site-trace-title" className={styles.traceTitle}>
              <Icon name="search" size={14} />
              {t('site.trace.title')}
            </figcaption>
            <ol className={styles.traceList}>
              {TRACE.map((step) => (
                <li key={step.id} className={styles.traceStep}>
                  <span className={styles.traceDot} aria-hidden="true">
                    <Icon name="check" size={12} />
                  </span>
                  <span className={styles.traceCode}>{step.code}</span>
                  <span className={styles.traceLabel}>{t(`site.trace.${step.id}`)}</span>
                </li>
              ))}
            </ol>
            <p className={styles.traceNote}>{t('site.trace.note')}</p>
          </figure>
        </div>
      </section>

      <section id="features" className={styles.section} aria-labelledby="site-features-title">
        <div className={styles.sectionInner}>
          <p className={styles.kicker}>{t('site.features.kicker')}</p>
          <h2 id="site-features-title" className={styles.sectionTitle}>
            {t('site.features.title')}
          </h2>
          <ul className={styles.featureGrid}>
            {FEATURES.map((feature) => (
              <li key={feature.id} className={styles.feature}>
                <span className={styles.featureIcon} aria-hidden="true">
                  <Icon name={feature.icon} size={20} />
                </span>
                <h3>{t(`site.features.${feature.id}.title`)}</h3>
                <p>{t(`site.features.${feature.id}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="flow" className={[styles.section, styles.sectionAlt].join(' ')} aria-labelledby="site-flow-title">
        <div className={styles.sectionInner}>
          <p className={styles.kicker}>{t('site.flow.kicker')}</p>
          <h2 id="site-flow-title" className={styles.sectionTitle}>
            {t('site.flow.title')}
          </h2>
          <ol className={styles.flow}>
            {FLOW.map((step, index) => (
              <li key={step.id} className={styles.flowStep}>
                <span className={styles.flowIcon} aria-hidden="true">
                  <Icon name={step.icon} size={22} />
                </span>
                <span className={styles.flowNo}>{String(index + 1).padStart(2, '0')}</span>
                <h3>{t(`site.flow.${step.id}.title`)}</h3>
                <p>{t(`site.flow.${step.id}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="site-points-title">
        <div className={styles.sectionInner}>
          <h2 id="site-points-title" className={styles.sectionTitle}>
            {t('site.points.title')}
          </h2>
          <ul className={styles.points}>
            {POINTS.map((point) => (
              <li key={point.id}>
                <Icon name={point.icon} size={18} />
                <span>
                  <strong>{t(`site.points.${point.id}.title`)}</strong>
                  {t(`site.points.${point.id}.text`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.cta} aria-labelledby="site-cta-title">
        <div className={styles.ctaInner}>
          <div>
            <h2 id="site-cta-title">{t('site.cta.title')}</h2>
            <p>{t('site.cta.text')}</p>
          </div>
          <div className={styles.ctaActions}>
            <Link href="/login" className={buttonClassName({ variant: 'primary', size: 'lg' })}>
              {t('site.signIn')}
            </Link>
            <Link href="/contact" className={styles.ctaLink}>
              {t('site.cta.contact')}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
