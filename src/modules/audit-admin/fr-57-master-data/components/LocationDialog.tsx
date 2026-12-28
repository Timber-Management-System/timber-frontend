'use client';

/** S-18.22 Add storage location (also used to edit one; the code never changes). */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { locationFailure, saveLocation, withDescendants } from '../api/locations.api';
import { LOCATION_TYPES, type LocationFailure, type StorageLocation } from '../types/locations.types';

const FORM_ID = 'master-location-form';

export function LocationDialog({
  location,
  all,
  onClose,
  onSaved,
}: {
  /** Set to edit; empty to add. */
  location?: StorageLocation;
  all: StorageLocation[];
  onClose: () => void;
  onSaved: (code: string, name: string, type: string, printLabel: boolean) => void;
}) {
  const t = useT();
  const [code, setCode] = useState(location?.code ?? '');
  const [name, setName] = useState(location?.name ?? '');
  const [type, setType] = useState(location?.type ?? '');
  const [parent, setParent] = useState(location?.parentId ? String(location.parentId) : '');
  const [capacity, setCapacity] = useState(location?.capacityM3 != null ? String(location.capacityM3) : '');
  const [printLabel, setPrintLabel] = useState(!location);
  const [errors, setErrors] = useState<Partial<Record<'code' | 'name' | 'type' | 'capacity', string>>>({});
  const [failure, setFailure] = useState<LocationFailure | null>(null);
  const [saving, setSaving] = useState(false);

  const blocked = location ? withDescendants(all, location.id) : new Set<number>();
  const parents = all.filter((l) => (l.active || l.id === location?.parentId) && !blocked.has(l.id));
  const types = [...new Set<string>([...LOCATION_TYPES, ...(location?.type ? [location.type] : [])])];

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (!code.trim()) found.code = t('validation.required');
    if (!name.trim()) found.name = t('validation.required');
    if (!type) found.type = t('validation.required');
    if (capacity.trim() && !(Number(capacity) > 0)) found.capacity = t('masterData.locations.capacityError');
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure(null);
    try {
      await saveLocation(
        {
          code: code.trim(),
          name: name.trim(),
          type,
          parentId: parent ? Number(parent) : null,
          capacityM3: capacity.trim() ? Number(capacity) : null,
        },
        location,
      );
      onSaved(code.trim(), name.trim(), type, printLabel);
      onClose();
    } catch (err) {
      const reason = locationFailure(err);
      if (reason === 'DUPLICATE_LOCATION_CODE') setErrors({ code: t(`masterData.locations.errors.${reason}`) });
      else setFailure(reason);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('masterData.title')}
      title={t(location ? 'masterData.locations.edit' : 'masterData.locations.add')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {t('common.save')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        {failure && <Callout tone="crit">{t(`masterData.locations.errors.${failure}`)}</Callout>}
        <TextField
          label={t('masterData.locations.col.code')}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          error={errors.code}
          maxLength={64}
          disabled={Boolean(location)}
          required
          autoFocus={!location}
        />
        <TextField
          label={t('masterData.locations.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          maxLength={255}
          required
        />
        <SelectField
          label={t('masterData.locations.col.type')}
          value={type}
          onChange={(e) => setType(e.target.value)}
          placeholder={t('common.select')}
          options={types.map((v) => ({ value: v, label: locationTypeLabel(t, v) }))}
          error={errors.type}
          required
        />
        <SelectField
          label={t('masterData.locations.parent')}
          value={parent}
          onChange={(e) => setParent(e.target.value)}
          placeholder={t('masterData.locations.noParent')}
          options={parents.map((l) => ({ value: String(l.id), label: `${l.code} · ${l.name}` }))}
        />
        <TextField
          label={t('masterData.locations.capacity')}
          type="number"
          min="0"
          step="0.001"
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          error={errors.capacity}
        />
        <Checkbox
          label={t('masterData.locations.printLabel')}
          checked={printLabel}
          onChange={(e) => setPrintLabel(e.target.checked)}
        />
      </form>
    </Dialog>
  );
}

export function locationTypeLabel(t: ReturnType<typeof useT>, type: string): string {
  return (LOCATION_TYPES as readonly string[]).includes(type) ? t(`masterData.locations.type.${type}`) : type || '-';
}
