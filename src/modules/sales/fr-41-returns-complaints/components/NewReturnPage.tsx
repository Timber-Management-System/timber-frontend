'use client';

/**
 * FR-41 · S-23.3 New return – select items.
 * Pick the customer and the invoice, tick the lines coming back and how much of each. The case goes
 * straight to the yard for inspection (S-23.4); nothing is credited until that is done and approved.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { formatDate, formatLkr, formatM3 } from '@/shared/lib/format';
import { roundLkr, type CaseCategory, type CaseChannel, type CaseItem } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { createCase, returnsErrorKey } from '../api/returns.api';
import { useCaseAccess } from '../hooks/useCaseAccess';
import { useReturns } from '../hooks/useReturns';
import { returnItemProblems } from '../utils/cases';

import { CATEGORIES, CHANNELS } from './NewComplaintDialog';
import styles from './Returns.module.css';
import { caseHref, RETURNS_LIST } from './status';

/** Return reasons that make sense for goods coming back. */
const RETURN_CATEGORIES = CATEGORIES.filter((c) => c !== 'LATE_DELIVERY' && c !== 'BILLING');

export function NewReturnPage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { data } = useReturns();
  const access = useCaseAccess();

  const [customerCode, setCustomerCode] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  /** Quantity coming back per invoice line (by description); missing = not ticked. */
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [category, setCategory] = useState<CaseCategory>('WRONG_SIZE');
  const [channel, setChannel] = useState<CaseChannel>('PHONE');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  if (!access.canCreate) {
    return (
      <PageBody narrow>
        <Callout tone="warn">{t('returns.noAccess')}</Callout>
      </PageBody>
    );
  }

  const invoices = (data?.invoices ?? []).filter((i) => i.customerCode === customerCode && i.status === 'ISSUED');
  const invoice = invoices.find((i) => i.id === invoiceId);
  const items: CaseItem[] = invoice
    ? invoice.lines
        .filter((l) => picked[l.description] !== undefined)
        .map((l) => ({ description: l.description, quantityM3: Number(picked[l.description]), unitPrice: l.unitPrice }))
    : [];
  const value = roundLkr(
    items.reduce((s, i) => s + (Number.isFinite(i.quantityM3) ? i.quantityM3 * i.unitPrice : 0), 0),
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!customerCode) found.customer = t('validation.required');
    if (!invoice) found.invoice = t('validation.required');
    if (description.trim().length < 5) found.description = t('returns.errors.TEXT_REQUIRED');
    const problems = invoice ? returnItemProblems(items, invoice) : [];
    if (problems.length) found.items = t(problems[0]);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setSaveError('');
    try {
      const created = await createCase(
        { type: 'RETURN', customerCode, invoiceId, category, channel, description, items, needsInspection: true },
        access.actor,
      );
      router.push(`${caseHref(created.id)}?created=1`);
    } catch (err) {
      setSaveError(t(returnsErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <PageBody narrow>
      <PageHeader
        breadcrumb={[{ label: t('returns.title'), href: RETURNS_LIST }, { label: t('returns.newReturn') }]}
        title={t('returns.newReturn')}
        description={t('returns.return.description')}
        actions={
          <Link href={RETURNS_LIST} className={buttonClassName({ variant: 'ghost' })}>
            <Icon name="arrowLeft" /> {t('common.back')}
          </Link>
        }
      />

      <form className={styles.form} onSubmit={submit} noValidate>
        <section className={styles.panel} aria-labelledby="step-1">
          <h2 id="step-1" className={styles.h3}>
            1. {t('returns.return.step1')}
          </h2>
          <div className={styles.formRow}>
            <SelectField
              label={t('returns.field.customer')}
              value={customerCode}
              placeholder={t('common.select')}
              onChange={(e) => {
                setCustomerCode(e.target.value);
                setInvoiceId('');
                setPicked({});
              }}
              options={(data?.customers ?? []).map((c) => ({ value: c.code, label: c.name }))}
              error={errors.customer}
              required
            />
            <SelectField
              label={t('returns.field.invoice')}
              value={invoiceId}
              placeholder={customerCode && !invoices.length ? t('returns.return.noInvoices') : t('common.select')}
              onChange={(e) => {
                setInvoiceId(e.target.value);
                setPicked({});
              }}
              options={invoices.map((i) => ({
                value: i.id,
                label: `${i.number} · ${formatDate(i.issueDate, locale)}${i.orderRef ? ` · ${i.orderRef}` : ''}`,
              }))}
              disabled={!invoices.length}
              error={errors.invoice}
              required
            />
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="step-2">
          <h2 id="step-2" className={styles.h3}>
            2. {t('returns.return.step2')}
          </h2>
          {!invoice ? (
            <p className={styles.muted}>{t('returns.return.pickInvoiceFirst')}</p>
          ) : (
            <DataTable caption={t('returns.return.step2')} minWidth={480} pageSize={false}>
              <thead>
                <tr>
                  <th scope="col">{t('returns.field.item')}</th>
                  <th scope="col" className={tableStyles.num}>
                    {t('returns.field.invoiced')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('returns.field.returning')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((l) => {
                  const ticked = picked[l.description] !== undefined;
                  return (
                    <tr key={l.description}>
                      <td>
                        <Checkbox
                          label={l.description}
                          description={`${l.species} · ${t('returns.grade', { grade: l.grade })}`}
                          checked={ticked}
                          onChange={(e) => {
                            const next = { ...picked };
                            if (e.target.checked) next[l.description] = String(l.quantityM3);
                            else delete next[l.description];
                            setPicked(next);
                          }}
                        />
                      </td>
                      <td className={tableStyles.num}>{formatM3(l.quantityM3, locale)}</td>
                      <td className={tableStyles.num}>
                        <span className={styles.qtyWithUnit}>
                          <input
                            className={styles.amountInput}
                            inputMode="decimal"
                            aria-label={t('returns.return.qtyFor', { item: l.description })}
                            value={picked[l.description] ?? ''}
                            disabled={!ticked}
                            onChange={(e) => setPicked({ ...picked, [l.description]: e.target.value })}
                          />
                          m³
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          )}
          {errors.items && (
            <p className={styles.fieldError} role="alert">
              {errors.items}
            </p>
          )}
          {value > 0 && (
            <p className={styles.muted}>{t('returns.return.value', { amount: formatLkr(value, locale) })}</p>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="step-3">
          <h2 id="step-3" className={styles.h3}>
            3. {t('returns.return.step3')}
          </h2>
          <div className={styles.formRow}>
            <SelectField
              label={t('returns.field.category')}
              value={category}
              onChange={(e) => setCategory(e.target.value as CaseCategory)}
              options={RETURN_CATEGORIES.map((c) => ({ value: c, label: t(`returns.category.${c}`) }))}
            />
            <SelectField
              label={t('returns.field.channel')}
              value={channel}
              onChange={(e) => setChannel(e.target.value as CaseChannel)}
              options={CHANNELS.map((c) => ({ value: c, label: t(`returns.channel.${c}`) }))}
            />
          </div>
          <TextAreaField
            label={t('returns.field.whatHappened')}
            hint={t('returns.return.descriptionHint')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={errors.description}
            rows={3}
            required
          />
        </section>

        <Callout tone="info">{t('returns.return.nextStep')}</Callout>
        {saveError && <Callout tone="crit">{saveError}</Callout>}
        <div className={styles.formActions}>
          <Link href={RETURNS_LIST} className={buttonClassName({ variant: 'ghost' })}>
            {t('common.cancel')}
          </Link>
          <Button type="submit" loading={saving} leftIcon={<Icon name="check" />}>
            {t('returns.return.save')}
          </Button>
        </div>
      </form>
    </PageBody>
  );
}
