'use client';

import { useState } from 'react';
import type { FieldError } from '../schemas/backupSchedule';

type Errors<TForm> = Partial<Record<keyof TForm, FieldError>>;

interface Options<TValue, TForm> {
  saved: TValue;
  toForm: (value: TValue) => TForm;
  toValue: (form: TForm) => TValue;
  validate: (form: TForm) => Errors<TForm>;
  onSave: (value: TValue) => Promise<boolean>;
}

export function useSettingsForm<TValue, TForm>({ saved, toForm, toValue, validate, onSave }: Options<TValue, TForm>) {
  const savedForm = toForm(saved);
  const [draft, setDraft] = useState<TForm>(savedForm);
  const [showErrors, setShowErrors] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const errors = validate(draft);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedForm);

  const update = (patch: Partial<TForm>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setJustSaved(false);
  };

  const submit = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length > 0) return;

    const value = toValue(draft);
    if (await onSave(value)) {
      setDraft(toForm(value)); 
      setShowErrors(false);
      setJustSaved(true);
    }
  };

  const discard = () => {
    setDraft(savedForm);
    setShowErrors(false);
    setJustSaved(false);
  };

  const visibleErrors: Errors<TForm> = showErrors ? errors : {};

  return { draft, update, errors: visibleErrors, isDirty, justSaved, submit, discard };
}