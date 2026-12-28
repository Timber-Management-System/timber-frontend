'use client';

/** Add or edit a grade (S-12.7). Limits and price factor are set on the grade rules page, with approval. */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { gradeFailure, saveGrade } from '../api/grades.api';
import { GRADE_APPLIES_TO, type Grade, type GradeFailure } from '../types/grades.types';

const FORM_ID = 'master-grade-form';

export function GradeDialog({
  grade,
  onClose,
  onSaved,
}: {
  /** The grade to edit; leave out to add a new one. */
  grade?: Grade;
  onClose: () => void;
  onSaved: (code: string) => void;
}) {
  const t = useT();
  const [code, setCode] = useState(grade?.code ?? '');
  const [name, setName] = useState(grade?.name ?? '');
  const [appliesTo, setAppliesTo] = useState<Grade['appliesTo']>(grade?.appliesTo ?? 'SAWN_TIMBER');
  const [description, setDescription] = useState(grade?.description ?? '');
  const [errors, setErrors] = useState<Partial<Record<'code' | 'name', string>>>({});
  const [failure, setFailure] = useState<GradeFailure | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (!code.trim()) found.code = t('validation.required');
    else if (!/^[A-Za-z0-9-]{1,8}$/.test(code.trim())) found.code = t('masterData.grades.codeError');
    if (!name.trim()) found.name = t('validation.required');
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure(null);
    try {
      await saveGrade(
        {
          code: code.trim(),
          name: name.trim(),
          appliesTo,
          description: description.trim(),
          version: grade?.version,
        },
        grade?.id,
      );
      onSaved(code.trim());
      onClose();
    } catch (err) {
      const reason = gradeFailure(err);
      if (reason === 'DUPLICATE_CODE') setErrors({ code: t(`masterData.grades.errors.${reason}`) });
      else setFailure(reason);
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('masterData.title')}
      title={grade ? t('masterData.grades.editTitle', { code: grade.code }) : t('masterData.grades.add')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {t(grade ? 'common.saveChanges' : 'masterData.grades.addSubmit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        {failure && <Callout tone="crit">{t(`masterData.grades.errors.${failure}`)}</Callout>}
        <TextField
          label={t('masterData.grades.col.code')}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          error={errors.code}
          maxLength={8}
          disabled={Boolean(grade)}
          required
          autoFocus={!grade}
        />
        <TextField
          label={t('masterData.grades.col.grade')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          maxLength={60}
          required
        />
        <SelectField
          label={t('masterData.grades.col.appliesTo')}
          value={appliesTo}
          onChange={(e) => setAppliesTo(e.target.value as Grade['appliesTo'])}
          options={GRADE_APPLIES_TO.map((v) => ({ value: v, label: t(`masterData.grades.applies.${v}`) }))}
          disabled={Boolean(grade)}
          required
        />
        <TextField
          label={t('masterData.grades.col.description')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
        />
      </form>
    </Dialog>
  );
}
