'use client';

/** Add or edit a reason code (S-22.6). */
import { useState } from 'react';

import { Checkbox } from '@/shared/components/ui/Checkbox';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { saveReasonCode } from '../api/lists.api';
import type { ReasonCode, ReasonList } from '../types/lists.types';

import { ListDialog } from './ListDialog';

export function ReasonCodeDialog({
  list,
  reason,
  onClose,
  onSaved,
}: {
  list: ReasonList;
  reason?: ReasonCode;
  onClose: () => void;
  onSaved: (code: string) => void;
}) {
  const t = useT();
  const [code, setCode] = useState(reason?.code ?? '');
  const [text, setText] = useState(reason?.reason ?? '');
  const [needsApproval, setNeedsApproval] = useState(reason?.needsApproval ?? false);
  const [needsPhoto, setNeedsPhoto] = useState(reason?.needsPhoto ?? false);
  const [errors, setErrors] = useState<Partial<Record<'code' | 'reason', string>>>({});

  const validate = () => {
    const found: typeof errors = {};
    if (!/^[A-Za-z0-9_-]{2,32}$/.test(code.trim())) found.code = t('masterData.reasons.codeError');
    if (!text.trim()) found.reason = t('validation.required');
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  return (
    <ListDialog
      title={reason ? t('masterData.lists.editTitle', { name: reason.code }) : t('masterData.reasons.add')}
      submitLabel={t(reason ? 'common.saveChanges' : 'masterData.reasons.add')}
      validate={validate}
      save={async () => {
        await saveReasonCode(
          { list, code: code.trim(), reason: text.trim(), needsApproval, needsPhoto, version: reason?.version },
          reason?.id,
        );
        onSaved(code.trim());
      }}
      onDuplicate={(message) => setErrors({ code: message })}
      onClose={onClose}
    >
      <TextField
        label={t('masterData.lists.code')}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        error={errors.code}
        hint={t(`masterData.reasons.lists.${list}`)}
        maxLength={32}
        disabled={Boolean(reason)}
        required
        autoFocus={!reason}
      />
      <TextField
        label={t('masterData.reasons.col.reason')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={errors.reason}
        maxLength={160}
        required
      />
      <Checkbox
        label={t('masterData.reasons.col.approval')}
        checked={needsApproval}
        onChange={(e) => setNeedsApproval(e.target.checked)}
      />
      <Checkbox
        label={t('masterData.reasons.col.photo')}
        checked={needsPhoto}
        onChange={(e) => setNeedsPhoto(e.target.checked)}
      />
    </ListDialog>
  );
}
