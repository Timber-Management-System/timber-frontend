'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useStockCopy } from '../copy';
import type { ReleaseResult } from '../hooks/useStockLines';
import type { StockItem } from '../types';
import { fmt } from '../utils';
import styles from './styles.module.css';

const FORM_ID = 'release-form';

/** Release some or all of a reservation, so the timber can be sold again. */
export function ReleaseForm({
  item,
  onSubmit,
  onClose,
}: {
  item: StockItem;
  onSubmit: (index: number, qtyM3: number) => Promise<ReleaseResult>;
  onClose: () => void;
}) {
  const copy = useStockCopy();
  const [index, setIndex] = useState(0);
  const [qty, setQty] = useState(String(item.reservations[0]?.qtyM3 ?? ''));
  const [error, setError] = useState<string | undefined>();
  const [server, setServer] = useState<string>();
  const [busy, setBusy] = useState(false);

  const selected = item.reservations[index];
  const label = (r: { reference: string; qtyM3: number }) =>
    copy.release.option(r.reference || copy.detail.noReference, fmt(r.qtyM3));

  const choose = (next: number) => {
    setIndex(next);
    setQty(String(item.reservations[next]?.qtyM3 ?? '')); // default: release the whole reservation
    setError(undefined);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await onSubmit(index, Number(qty));
    setBusy(false);
    if (res.ok) return onClose();
    setError(res.error && copy.errors[res.error].replace('{reserved}', fmt(selected?.qtyM3 ?? 0)));
    setServer(res.server);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      closeOnEscape={false}
      eyebrow={copy.kicker}
      title={copy.release.title(item.code)}
      description={copy.release.description}
      closeLabel={copy.close}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {copy.cancel}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={busy}>
          {copy.release.submit}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.formStack}>
        {server && <Callout tone="crit">{server}</Callout>}
        <Callout tone="info">
          {item.species}
          {item.grade ? ` ${item.grade}` : ''} · {item.size} · {item.location}. {copy.detail.reserved}:{' '}
          {fmt(item.reservedM3)} m³.
        </Callout>
        <FormSection number="01" title={copy.release.title(item.code)}>
          <SelectField
            label={copy.release.reservation}
            required
            options={item.reservations.map((r, i) => ({ value: String(i), label: label(r) }))}
            value={String(index)}
            onChange={(e) => choose(Number(e.target.value))}
          />
          <TextField
            label={copy.release.qty}
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={qty}
            error={error}
            onChange={(e) => setQty(e.target.value)}
          />
        </FormSection>
      </form>
    </Dialog>
  );
}
