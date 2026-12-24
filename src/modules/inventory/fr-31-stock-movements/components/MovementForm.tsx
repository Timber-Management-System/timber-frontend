'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useMovementCopy } from '../copy';
import type { RecordResult } from '../hooks/useStockMovements';
import { needsApproval, stockViolation, validateMovement, type MovementErrors } from '../schemas/movement';
import type { MovementInput, MovementType, StockLine, Violation } from '../types';
import { MOVEMENT_TYPES, availableM3, fmt } from '../utils';
import styles from './styles.module.css';

const FORM_ID = 'movement-form';

/** Record a receive, transfer, issue, adjust or scrap entry. */
export function MovementForm({
  items,
  onSubmit,
  onClose,
}: {
  items: StockLine[];
  onSubmit: (input: MovementInput) => Promise<RecordResult>;
  onClose: () => void;
}) {
  const copy = useMovementCopy();
  const t = copy.form;
  const [type, setType] = useState<MovementType>('receive');
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('');
  const [direction, setDirection] = useState<'increase' | 'decrease'>('increase');
  const [toLocation, setToLocation] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<MovementErrors>({});
  const [blocked, setBlocked] = useState<Violation | null>(null);
  const [server, setServer] = useState<string>();
  const [busy, setBusy] = useState(false);

  const item = items.find((i) => i.id === itemId);
  const input: MovementInput = {
    type,
    itemId,
    qtyM3: Number(qty),
    direction: type === 'adjust' ? direction : undefined,
    toLocation: type === 'transfer' ? toLocation : undefined,
    reason,
    reference,
  };
  // Live BR-05 warning while typing.
  const live = item && Number(qty) > 0 ? stockViolation({ type, qtyM3: Number(qty), direction }, item) : null;
  const readyForApproval = needsApproval(type) && Object.keys(validateMovement(input, item)).length === 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await onSubmit(input);
    setBusy(false);
    if (res.ok) return onClose();
    setErrors(res.errors ?? {});
    setBlocked(res.blocked ?? null);
    setServer(res.server);
  };

  const err = (k: keyof MovementInput) => (errors[k] ? copy.errors[errors[k]] : undefined);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      closeOnEscape={false}
      eyebrow={copy.kicker}
      title={t.title}
      description={t.subtitle}
      closeLabel={copy.close}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {copy.cancel}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={busy}>
          {needsApproval(type) ? t.submitApproval : t.submitPost}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.formStack}>
        {server && <Callout tone="crit">{server}</Callout>}
        {blocked && (
          <Callout tone="crit">
            {t.blockedPrefix} {copy.violation(blocked)} {t.blockedSuffix}
          </Callout>
        )}
        {live && !blocked && (
          <Callout tone="warn">
            {copy.violation(live)} {t.willBeBlocked}
          </Callout>
        )}

        <FormSection number="01" title={t.sectionMovement}>
          <SelectField
            label={t.type}
            required
            options={MOVEMENT_TYPES.map((k) => ({ value: k, label: copy.movementType[k] }))}
            value={type}
            error={err('type')}
            onChange={(e) => {
              setType(e.target.value as MovementType);
              setErrors({});
              setBlocked(null);
            }}
          />
          <TextField
            label={t.qty}
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={qty}
            error={err('qtyM3')}
            onChange={(e) => setQty(e.target.value)}
          />
          <FullWidth>
            <SelectField
              label={t.item}
              required
              placeholder={t.selectItem}
              options={items.map((i) => ({
                value: i.id,
                label: t.itemOption(i.code, i.species, i.grade, i.size, i.location, fmt(availableM3(i))),
              }))}
              value={itemId}
              error={err('itemId')}
              onChange={(e) => setItemId(e.target.value)}
            />
          </FullWidth>
          {type === 'adjust' && (
            <SelectField
              label={t.adjustment}
              options={[
                { value: 'increase', label: t.increase },
                { value: 'decrease', label: t.decrease },
              ]}
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'increase' | 'decrease')}
            />
          )}
          {type === 'transfer' && (
            <TextField
              label={t.moveTo}
              required
              placeholder={t.destinationPlaceholder}
              value={toLocation}
              error={err('toLocation')}
              onChange={(e) => setToLocation(e.target.value)}
            />
          )}
        </FormSection>

        <FormSection number="02" title={t.sectionDetails}>
          <TextField
            label={`${t.reference} ${copy.optional}`}
            placeholder={t.referencePlaceholder}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
          <TextField
            label={`${t.reason} ${needsApproval(type) ? '' : copy.optional}`.trim()}
            required={needsApproval(type)}
            hint={readyForApproval ? t.waitsForApproval : undefined}
            value={reason}
            error={err('reason')}
            onChange={(e) => setReason(e.target.value)}
          />
        </FormSection>
      </form>
    </Dialog>
  );
}
