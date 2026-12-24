'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';

import { useStockCopy } from '../copy';
import type { SaveResult } from '../hooks/useStockLines';
import { nextItemCode, type AddStockErrors } from '../schemas/addStock';
import type { ItemType, NewStockInput, StockItem } from '../types';
import { GRADES, ITEM_TYPES, allowedStages } from '../utils';
import styles from './styles.module.css';

const FORM_ID = 'stock-form';

/**
 * Add a new stock line, or edit a raw log / work-in-progress line.
 * When editing, the Stage field moves the line forward: raw log → work-in-progress → finished timber.
 */
export function StockForm({
  items,
  item,
  onSubmit,
  onClose,
}: {
  items: StockItem[];
  item?: StockItem; // set = edit mode
  onSubmit: (input: NewStockInput) => Promise<SaveResult>;
  onClose: () => void;
}) {
  const copy = useStockCopy();
  const editing = !!item;
  const [type, setType] = useState<ItemType>(item?.type ?? 'raw_log');
  const [code, setCode] = useState('');
  const [species, setSpecies] = useState(item?.species ?? '');
  const [grade, setGrade] = useState('');
  const [size, setSize] = useState('');
  const [length, setLength] = useState(item?.type === 'raw_log' ? String(parseFloat(item.size) || '') : '');
  const [location, setLocation] = useState(item?.location ?? '');
  const [qty, setQty] = useState(item ? String(item.onHandM3) : '');
  const [low, setLow] = useState('5');
  const [errors, setErrors] = useState<AddStockErrors>({});
  const [server, setServer] = useState<string>();
  const [busy, setBusy] = useState(false);

  const stageOptions = (editing ? allowedStages(item.type) : ITEM_TYPES).map((k) => ({
    value: k,
    label: copy.itemType[k],
  }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await onSubmit({
      type,
      code,
      species,
      grade,
      size,
      lengthM: Number(length),
      location,
      qtyM3: Number(qty),
      lowStockM3: Number(low) || 0,
    });
    setBusy(false);
    if (res.ok) return onClose();
    setErrors(res.errors);
    setServer(res.server);
  };

  const err = (k: keyof NewStockInput) => {
    const key = errors[k];
    return key ? copy.errors[key].replace('{code}', code.trim().toUpperCase()) : undefined;
  };

  const title = editing ? copy.editStock.title(copy.itemType[item.type], item.code) : copy.addStock.title;

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      closeOnEscape={false}
      eyebrow={copy.kicker}
      title={title}
      description={editing ? copy.editStock.description : copy.addStock.description}
      closeLabel={copy.close}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {copy.cancel}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} disabled={busy}>
          {editing ? copy.editStock.submit : copy.addStock.submit}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.formStack}>
        {server && <Callout tone="crit">{server}</Callout>}
        <FormSection number="01" title={copy.form.sectionDetails}>
          <SelectField
            label={editing ? copy.form.stage : copy.form.stockType}
            hint={editing ? copy.editStock.stageHint : undefined}
            options={stageOptions}
            value={type}
            onChange={(e) => {
              setType(e.target.value as ItemType);
              setErrors({});
            }}
          />
          {editing ? (
            <TextField label={copy.form.code} value={item.code} readOnly hint={copy.form.codeLocked} />
          ) : (
            <TextField
              label={`${copy.form.code} ${copy.optional}`}
              value={code}
              placeholder={nextItemCode(items, type)}
              hint={copy.form.codeHint}
              error={err('code')}
              onChange={(e) => setCode(e.target.value)}
            />
          )}
          <TextField
            label={copy.form.species}
            required
            placeholder={copy.form.speciesPlaceholder}
            value={species}
            error={err('species')}
            onChange={(e) => setSpecies(e.target.value)}
          />
          {type === 'finished' && (
            <SelectField
              label={copy.form.grade}
              required
              placeholder={copy.form.selectGrade}
              options={GRADES.map((g) => ({ value: g, label: g }))}
              value={grade}
              error={err('grade')}
              onChange={(e) => setGrade(e.target.value)}
            />
          )}
          {type === 'finished' && (
            <TextField
              label={copy.form.size}
              required
              placeholder={copy.form.sizePlaceholder}
              value={size}
              error={err('size')}
              onChange={(e) => setSize(e.target.value)}
            />
          )}
          {type === 'raw_log' && (
            <TextField
              label={copy.form.length}
              required
              type="number"
              min="0"
              step="0.1"
              inputMode="decimal"
              value={length}
              error={err('lengthM')}
              onChange={(e) => setLength(e.target.value)}
            />
          )}
        </FormSection>

        <FormSection number="02" title={copy.form.sectionQuantity}>
          <TextField
            label={copy.form.qty}
            required
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={qty}
            error={err('qtyM3')}
            onChange={(e) => setQty(e.target.value)}
          />
          <TextField
            label={copy.form.location}
            required
            placeholder={copy.form.locationPlaceholder}
            value={location}
            error={err('location')}
            onChange={(e) => setLocation(e.target.value)}
          />
          {type === 'finished' && (
            <TextField
              label={copy.form.low}
              type="number"
              min="0"
              step="0.5"
              value={low}
              error={err('lowStockM3')}
              onChange={(e) => setLow(e.target.value)}
            />
          )}
        </FormSection>
      </form>
    </Dialog>
  );
}
