'use client';

/**
 * S-19.9 Share read-only link. The link opens this report, limited to one permit or all permits;
 * the regulator signs in with an Auditor account, so nothing can be changed through it.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { addDays, companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { createSharedLink, traceErrorKey, type SharedLink } from '../api/traceability.api';

import styles from './Traceability.module.css';

const DAYS = [7, 14, 30];

export function shareUrl(scope: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}/reports/traceability-audit${scope === 'ALL' ? '' : `?permit=${encodeURIComponent(scope)}`}`;
}

export function ShareLinkDialog({
  permits,
  defaultScope,
  by,
  onClose,
  onCreated,
}: {
  permits: string[];
  defaultScope: string;
  by: string;
  onClose: () => void;
  onCreated: (link: SharedLink) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [recipient, setRecipient] = useState('');
  const [email, setEmail] = useState('');
  const [scope, setScope] = useState(defaultScope);
  const [days, setDays] = useState('14');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<SharedLink | null>(null);
  const [copied, setCopied] = useState(false);
  const expiresOn = addDays(companyToday(), Number(days));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const link = await createSharedLink({ recipient, email, scope, expiresOn }, by);
      setCreated(link);
      onCreated(link);
    } catch (err) {
      setError(t(traceErrorKey(err)));
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(shareUrl(created.scope));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      eyebrow={t('traceAudit.title')}
      title={t('traceAudit.share.title')}
      description={t('traceAudit.share.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {created ? t('common.close') : t('common.cancel')}
        </Button>
      }
      footer={
        created ? (
          <Button onClick={copy}>{copied ? t('traceAudit.share.copied') : t('traceAudit.share.copy')}</Button>
        ) : (
          <Button type="submit" form="share-link-form" loading={saving}>
            {t('traceAudit.share.create')}
          </Button>
        )
      }
    >
      {created ? (
        <div className={styles.form}>
          <Callout tone="ok">
            {t('traceAudit.share.createdMsg', {
              recipient: created.recipient,
              date: formatDate(created.expiresOn, locale),
            })}
          </Callout>
          <TextField label={t('traceAudit.share.link')} value={shareUrl(created.scope)} readOnly />
        </div>
      ) : (
        <form id="share-link-form" className={styles.form} onSubmit={submit} noValidate>
          <TextField
            label={t('traceAudit.share.recipient')}
            hint={t('traceAudit.share.recipientHint')}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            required
          />
          <TextField
            label={t('traceAudit.share.email')}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <SelectField
            label={t('traceAudit.share.scope')}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            options={[
              { value: 'ALL', label: t('traceAudit.share.allPermits') },
              ...permits.map((p) => ({ value: p, label: p })),
            ]}
          />
          <SelectField
            label={t('traceAudit.share.validFor')}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            options={DAYS.map((d) => ({ value: String(d), label: t('traceAudit.share.days', { days: d }) }))}
            hint={t('traceAudit.share.expiresOn', { date: formatDate(expiresOn, locale) })}
          />
          {error && <Callout tone="crit">{error}</Callout>}
        </form>
      )}
    </Dialog>
  );
}
