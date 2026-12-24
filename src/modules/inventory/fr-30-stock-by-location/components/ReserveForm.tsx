'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';

import { useStockCopy } from '../copy';
import type { ReserveResult } from '../hooks/useStockLines';
import type { StockItem } from '../types';
import { availableM3, fmt } from '../utils';
import styles from './styles.module.css';

const FORM_ID = 'reserve-form';

/** Reserve finished timber for a sales order. */
export function ReserveForm({
  item,
  onSubmit,
  onClose,
}: {
  item: StockItem;
  onSubmit: (qtyM3: number, reference: string) => Promise<ReserveResult>;
  onClose: () => void;
}) {
  const copy = useStockCopy();
  const [qty, setQty] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [server, setServer] = useState<string>();
  const [busy, setBusy] = useState(false);
  const available = fmt(availableM3(item));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await onSubmit(Number(qty), reference);
    setBusy(false);
    if (res.ok) return onClose();
    setError(res.error && copy.errors[res.error].replace('{available}', available));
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
      title={copy.reserve.title(item.code)}
      description={copy.reserve.description}
      closeLabel={copy.close}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {copy.cancel}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={busy}>
          {copy.reserve.submit}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.formStack}>
        {server && <Callout tone="crit">{server}</Callout>}
        <Callout tone="info">
          {item.species}
          {item.grade ? ` ${item.grade}` : ''} · {item.size} · {item.location}. {copy.reserve.available(available)}
        </Callout>
        <FormSection number="01" title={copy.reserve.title(item.code)}>
          <TextField
            label={copy.reserve.qty}
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={qty}
            error={error}
            onChange={(e) => setQty(e.target.value)}
          />
          <TextField
            label={`${copy.reserve.reference} ${copy.optional}`}
            placeholder={copy.reserve.referencePlaceholder}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </FormSection>
      </form>
    </Dialog>
  );
}
