'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './site.module.css';

interface ContactForm {
  name: string;
  email: string;
  company: string;
  message: string;
}

const EMPTY: ContactForm = { name: '', email: '', company: '', message: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Contact page (WR-10). This is a demo website: there is no contact endpoint, so the message is
 * checked and acknowledged but not sent or stored anywhere.
 */
export function ContactPage() {
  const t = useT();
  const [form, setForm] = useState<ContactForm>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof ContactForm, string>>>({});
  const [sent, setSent] = useState(false);

  const set = (field: keyof ContactForm) => (value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!form.name.trim()) next.name = t('site.contact.errors.name');
    if (!EMAIL.test(form.email.trim())) next.email = t('site.contact.errors.email');
    if (form.message.trim().length < 10) next.message = t('site.contact.errors.message');
    setErrors(next);
    if (Object.keys(next).length) return;
    setSent(true);
    setForm(EMPTY);
  };

  return (
    <section className={styles.section} aria-labelledby="site-contact-title">
      <div className={[styles.sectionInner, styles.contact].join(' ')}>
        <div className={styles.contactIntro}>
          <p className={styles.kicker}>{t('site.nav.contact')}</p>
          <h1 id="site-contact-title" className={styles.sectionTitle}>
            {t('site.contact.title')}
          </h1>
          <p className={styles.contactLead}>{t('site.contact.lead')}</p>
          <ul className={styles.contactFacts}>
            <li>
              <Icon name="user" size={18} />
              <span>
                <strong>{t('site.contact.staffTitle')}</strong>
                {t('site.contact.staffText')}{' '}
                <Link href="/login">{t('site.signIn')}</Link>
              </span>
            </li>
            <li>
              <Icon name="cart" size={18} />
              <span>
                <strong>{t('site.contact.customerTitle')}</strong>
                {t('site.contact.customerText')}
              </span>
            </li>
          </ul>
        </div>

        <form className={styles.contactForm} noValidate onSubmit={submit}>
          {sent ? (
            <Callout tone="ok" title={t('site.contact.sentTitle')}>
              {t('site.contact.sentText')}
            </Callout>
          ) : null}
          <TextField
            label={t('site.contact.name')}
            value={form.name}
            error={errors.name}
            autoComplete="name"
            required
            onChange={(event) => set('name')(event.target.value)}
          />
          <TextField
            label={t('site.contact.email')}
            type="email"
            value={form.email}
            error={errors.email}
            autoComplete="email"
            required
            onChange={(event) => set('email')(event.target.value)}
          />
          <TextField
            label={t('site.contact.company')}
            value={form.company}
            autoComplete="organization"
            onChange={(event) => set('company')(event.target.value)}
          />
          <TextAreaField
            label={t('site.contact.message')}
            value={form.message}
            error={errors.message}
            rows={5}
            required
            onChange={(event) => set('message')(event.target.value)}
          />
          <div>
            <Button type="submit">{t('site.contact.send')}</Button>
          </div>
          <p className={styles.formNote}>{t('site.contact.demoNote')}</p>
        </form>
      </div>
    </section>
  );
}
