'use client';

/**
 * FR-41 · S-23.5 Resolution & credit note. The credit amount is filled in from what the yard
 * accepted (value + VAT) and can be lowered, never raised above what is left on the invoice.
 * A credit note, a replacement or a write-off / re-grade goes to someone else for approval (BR-07).
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatLkr } from '@/shared/lib/format';
import { roundLkr, type LedgerCase, type ResolutionType, type SalesLedger } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { proposeResolution, returnsErrorKey, type Actor } from '../api/returns.api';
import { creditableAmount, resolutionNeedsApproval, suggestedCredit } from '../utils/cases';

import styles from './Returns.module.css';

const TYPES: ResolutionType[] = ['CREDIT_NOTE', 'REPLACEMENT', 'NO_ACTION'];

export function ResolutionForm({
  caseItem,
  ledger,
  actor,
  onSaved,
}: {
  caseItem: LedgerCase;
  ledger: SalesLedger;
  actor: Actor;
  onSaved: (updated: LedgerCase) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const lkr = (n: number) => formatLkr(n, locale);
  const invoice = ledger.invoices.find((i) => i.id === caseItem.invoiceId);
  const maxCredit = invoice ? creditableAmount(invoice, ledger.creditNotes) : 0;
  const suggested = invoice ? Math.min(maxCredit, suggestedCredit(caseItem, invoice.taxRate)) : 0;

  const [type, setType] = useState<ResolutionType>(invoice && suggested > 0 ? 'CREDIT_NOTE' : 'NO_ACTION');
  const [amountText, setAmountText] = useState(suggested ? String(suggested) : '');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; note?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const needsApproval = resolutionNeedsApproval(type, caseItem.inspection?.condition);
  const types = invoice ? TYPES : TYPES.filter((x) => x !== 'CREDIT_NOTE');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    const amount = roundLkr(Number(amountText));
    if (type === 'CREDIT_NOTE') {
      if (!(amount > 0)) found.amount = t('returns.errors.AMOUNT_REQUIRED');
      else if (amount > maxCredit) found.amount = t('returns.errors.AMOUNT_TOO_HIGH');
    }
    if (note.trim().length < 5) found.note = t('returns.errors.TEXT_REQUIRED');
    setErrors(found);
    if (found.amount || found.note) return;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await proposeResolution(
        caseItem.id,
        { type, amount: type === 'CREDIT_NOTE' ? amount : 0, note },
        actor,
      );
      onSaved(updated);
    } catch (err) {
      setSaveError(t(returnsErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <RadioGroup
        legend={t('returns.resolution.type')}
        name={`resolution-${caseItem.id}`}
        value={type}
        onChange={(v) => setType(v as ResolutionType)}
        options={types.map((x) => ({
          value: x,
          label: t(`returns.resolutionType.${x}`),
          description: t(`returns.resolutionHint.${x}`),
        }))}
      />
      {type === 'CREDIT_NOTE' && invoice && (
        <TextField
          label={t('returns.resolution.amount')}
          inputMode="decimal"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          hint={t('returns.resolution.amountHint', {
            suggested: lkr(suggested),
            max: lkr(maxCredit),
            invoice: invoice.number,
          })}
          error={errors.amount}
          required
        />
      )}
      <TextAreaField
        label={t('returns.resolution.note')}
        hint={t('returns.resolution.noteHint')}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={errors.note}
        required
      />
      <Callout tone={needsApproval ? 'warn' : 'info'}>
        {t(needsApproval ? 'returns.resolution.needsApproval' : 'returns.resolution.noApproval')}
      </Callout>
      {saveError && <Callout tone="crit">{saveError}</Callout>}
      <div className={styles.formActions}>
        <Button type="submit" loading={saving}>
          {t(needsApproval ? 'returns.resolution.sendForApproval' : 'returns.resolution.resolve')}
        </Button>
      </div>
    </form>
  );
}
