'use client';

/**
 * FR-42 · S-24.7 Raise a complaint or return, and follow up on it. The customer sees their cases in
 * plain words and the replies from the sales team (internal notes are never sent to the portal).
 */
import { useState, type FormEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatTime } from '@/shared/lib/format';
import type { CaseCategory, CaseType, LedgerCase } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { portalErrorKey, raisePortalCase, replyToPortalCase } from '../api/portal.api';
import type { PortalAccount } from '../utils/portal';

import styles from './Portal.module.css';
import { PortalFrame } from './PortalFrame';
import { CASE_TONE } from './status';

const CATEGORIES: CaseCategory[] = [
  'QUALITY',
  'WRONG_SIZE',
  'SHORT_DELIVERY',
  'DAMAGED',
  'LATE_DELIVERY',
  'BILLING',
  'OTHER',
];

export function PortalSupportPage() {
  const t = useT();
  const [raising, setRaising] = useState(false);
  const [message, setMessage] = useState('');

  return (
    <PortalFrame narrow>
      {(account, reload, email) => {
        const cases = [...account.cases].sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));
        return (
          <>
            <PageHeader
              title={t('portal.support.title')}
              description={t('portal.support.description')}
              actions={
                <Button leftIcon={<Icon name="plus" />} onClick={() => setRaising(true)}>
                  {t('portal.support.raise')}
                </Button>
              }
            />
            <div aria-live="polite" className={styles.message}>
              {message && <Callout tone="ok">{message}</Callout>}
            </div>
            {cases.length === 0 ? (
              <EmptyState icon="inbox" title={t('portal.support.empty')} text={t('portal.support.emptyHint')} />
            ) : (
              <ul className={styles.caseList}>
                {cases.map((c) => (
                  <CaseCard
                    key={c.id}
                    item={c}
                    account={account}
                    email={email}
                    onReplied={() => {
                      setMessage(t('portal.support.replySent'));
                      reload();
                    }}
                  />
                ))}
              </ul>
            )}
            {raising && (
              <RaiseDialog
                account={account}
                email={email}
                onClose={() => setRaising(false)}
                onSaved={(c) => {
                  setMessage(t('portal.support.raisedMsg', { ref: c.ref }));
                  reload();
                }}
              />
            )}
          </>
        );
      }}
    </PortalFrame>
  );
}

function CaseCard({
  item,
  account,
  email,
  onReplied,
}: {
  item: LedgerCase;
  account: PortalAccount;
  email: string;
  onReplied: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const invoice = account.invoices.find((i) => i.id === item.invoiceId);
  const credit = account.creditNotes.find((n) => n.caseId === item.id);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    setError('');
    try {
      await replyToPortalCase(email, item.id, reply);
      setReply('');
      onReplied();
    } catch (err) {
      setError(t(portalErrorKey(err)));
    } finally {
      setSending(false);
    }
  }

  return (
    <li className={styles.panel}>
      <div className={styles.cardTop}>
        <span>
          <span className={styles.mono}>{item.ref}</span> · {t(`portal.caseType.${item.type}`)} ·{' '}
          {t(`portal.category.${item.category}`)}
        </span>
        <Badge tone={CASE_TONE[item.status]}>{t(`portal.caseStatus.${item.status}`)}</Badge>
      </div>
      <p className={styles.muted}>
        {t('portal.support.raisedOn', { date: formatDate(toCompanyDate(item.raisedAt), locale) })}
        {invoice && ` · ${invoice.number}`}
      </p>
      {credit && (
        <Callout tone="ok">
          {t('portal.support.credited', { number: credit.number, amount: formatLkr(credit.amount, locale) })}
        </Callout>
      )}
      <ul className={styles.thread}>
        {item.messages.map((m, i) => (
          <li
            key={`${m.at}-${i}`}
            className={m.by === account.customer.contactName ? styles.msgMine : styles.msgTheirs}
          >
            <span className={styles.cardTop}>
              <strong>
                {m.by === account.customer.contactName ? t('portal.support.you') : t('portal.support.team')}
              </strong>
              <span className={styles.muted}>
                {formatDate(toCompanyDate(m.at), locale)} {formatTime(m.at, locale)}
              </span>
            </span>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>
      {item.status !== 'CLOSED' && (
        <form className={styles.replyForm} onSubmit={send}>
          <TextAreaField
            label={t('portal.support.replyLabel', { ref: item.ref })}
            rows={2}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            error={error}
          />
          <Button type="submit" variant="secondary" loading={sending} disabled={!reply.trim()}>
            {t('portal.support.send')}
          </Button>
        </form>
      )}
    </li>
  );
}

function RaiseDialog({
  account,
  email,
  onClose,
  onSaved,
}: {
  account: PortalAccount;
  email: string;
  onClose: () => void;
  onSaved: (c: LedgerCase) => void;
}) {
  const t = useT();
  const [type, setType] = useState<CaseType>('COMPLAINT');
  const [invoiceId, setInvoiceId] = useState('');
  const [category, setCategory] = useState<CaseCategory>('QUALITY');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (description.trim().length < 10) {
      setError(t('portal.errors.TEXT_REQUIRED'));
      return;
    }
    setError('');
    setSaving(true);
    setSaveError('');
    try {
      const c = await raisePortalCase(email, { type, invoiceId: invoiceId || undefined, category, description });
      onSaved(c);
      onClose();
    } catch (err) {
      setSaveError(t(portalErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      title={t('portal.support.raise')}
      description={t('portal.support.raiseText')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="portal-case-form" loading={saving}>
          {t('portal.support.submit')}
        </Button>
      }
    >
      <form id="portal-case-form" className={styles.form} onSubmit={submit} noValidate>
        <RadioGroup
          legend={t('portal.support.what')}
          name="portal-case-type"
          value={type}
          onChange={(v) => setType(v as CaseType)}
          inline
          options={(['COMPLAINT', 'RETURN'] as CaseType[]).map((v) => ({
            value: v,
            label: t(`portal.caseType.${v}`),
            description: t(`portal.caseTypeHint.${v}`),
          }))}
        />
        <div className={styles.formRow}>
          <SelectField
            label={t('portal.field.invoice')}
            value={invoiceId}
            placeholder={t('portal.support.noInvoice')}
            onChange={(e) => setInvoiceId(e.target.value)}
            options={account.invoices
              .filter((i) => i.status === 'ISSUED')
              .map((i) => ({ value: i.id, label: `${i.number}${i.orderRef ? ` · ${i.orderRef}` : ''}` }))}
          />
          <SelectField
            label={t('portal.support.reason')}
            value={category}
            onChange={(e) => setCategory(e.target.value as CaseCategory)}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`portal.category.${c}`) }))}
          />
        </div>
        <TextAreaField
          label={t('portal.support.details')}
          hint={t('portal.support.detailsHint')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={error}
          rows={5}
          required
        />
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
