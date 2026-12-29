'use client';

/** The frame of an add / edit popup for a master data entry: form, errors and the Save button. */
import { useState, type FormEvent, type ReactNode } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listFailure } from '../api/lists.api';

export function ListDialog({
  title,
  submitLabel,
  validate,
  save,
  onDuplicate,
  onClose,
  children,
}: {
  title: string;
  submitLabel: string;
  /** Returns false when a field is wrong (the fields show why). */
  validate: () => boolean;
  save: () => Promise<void>;
  /** Puts "code already used" under the code field. */
  onDuplicate: (text: string) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const formId = 'master-list-form';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setFailure('');
    try {
      await save();
      onClose();
    } catch (err) {
      const reason = listFailure(err);
      const text = t(`masterData.lists.errors.${reason}`);
      if (reason === 'DUPLICATE_CODE') onDuplicate(text);
      else setFailure(text);
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('masterData.title')}
      title={title}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={saving}>
          {submitLabel}
        </Button>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        {failure && <Callout tone="crit">{failure}</Callout>}
        {children}
      </form>
    </Dialog>
  );
}
