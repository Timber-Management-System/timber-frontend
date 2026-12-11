'use client';

/**
 * FR-41 · S-23.7 Reply to customer (dialog), also used for internal notes.
 * Replies are shown to the customer in the portal (FR-42) and sent by email; notes stay internal.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import type { LedgerCase } from '@/shared/types/sales-ledger';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { addMessage, returnsErrorKey, type Actor } from '../api/returns.api';

import styles from './Returns.module.css';

export function MessageDialog({
  caseItem,
  external,
  email,
  actor,
  onClose,
  onSaved,
}: {
  caseItem: LedgerCase;
  external: boolean;
  email: string;
  actor: Actor;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useT();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const kind = external ? 'reply' : 'note';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      setError(t('validation.required'));
      return;
    }
    setError('');
    setSaving(true);
    setSaveError('');
    try {
      await addMessage(caseItem.id, text, external, actor);
      onSaved();
      onClose();
    } catch (err) {
      setSaveError(t(returnsErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      eyebrow={caseItem.ref}
      title={t(`returns.${kind}.title`)}
      description={external ? t('returns.reply.text', { email }) : t('returns.note.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="case-message-form" loading={saving}>
          {t(`returns.${kind}.send`)}
        </Button>
      }
    >
      <form id="case-message-form" className={styles.form} onSubmit={submit} noValidate>
        <TextAreaField
          label={t(`returns.${kind}.label`)}
          value={text}
          onChange={(e) => setText(e.target.value)}
          error={error}
          rows={5}
          required
        />
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
