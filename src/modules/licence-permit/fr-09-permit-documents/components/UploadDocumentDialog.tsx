'use client';

/** S-18.5 Upload permit document / BR-09 replacement scan dialog. */
import { useEffect, useId, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { documentErrorCode, listLinkablePermits, permitsFor, uploadPermitDocument } from '../api/permit-documents.api';
import {
  ACCEPTED_FILES,
  MAX_FILE_MB,
  RETENTION_YEARS,
  TITLE_MAX,
  computeSha256,
  formatFileSize,
  validateUpload,
  type UploadErrors,
} from '../schemas/permit-document.schema';
import type { LinkablePermit, PermitDocument, UploadCategory, UploadFormValues } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';
import { UPLOAD_CATEGORIES, categoryKey } from './status';

const FORM_ID = 'permit-doc-upload-form';

/** "Forestry_Licence_2026_Signed.pdf" → "Forestry Licence 2026 Signed" (a starting title). */
function titleFromFile(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .slice(0, TITLE_MAX);
}

/** Server error codes with their own message (BR-06 expiry, wrong file type). */
const UPLOAD_ERRORS: Record<string, string> = {
  BR06_PERMIT_EXPIRED: 'permitDocs.br06.title',
  INVALID_FILE: 'permitDocs.upload.fileType',
  FILE_TYPE_NOT_ALLOWED: 'permitDocs.upload.fileType',
};

export function UploadDocumentDialog({
  actor,
  existingDocs = [],
  replacesDoc,
  onClose,
  onSaved,
}: {
  actor: string;
  existingDocs?: PermitDocument[];
  /** BR-09: when logging a replacement/adjustment scan for an existing document. */
  replacesDoc?: PermitDocument;
  onClose: () => void;
  onSaved: (doc: PermitDocument) => void;
}) {
  const t = useT();
  const fileId = useId();
  const [permits, setPermits] = useState<LinkablePermit[]>([]);
  const [values, setValues] = useState<UploadFormValues>({
    category: replacesDoc && replacesDoc.category !== 'COMPLIANCE_REPORT' ? replacesDoc.category : '',
    linkedRef: replacesDoc?.linkedRef ?? '',
    title: replacesDoc ? `${replacesDoc.title} (Adjustment)` : '',
    note: '',
  });
  const [file, setFile] = useState<File | null>(null);
  const [checksum, setChecksum] = useState<string>('');
  const [errors, setErrors] = useState<UploadErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listLinkablePermits()
      .then((list) => {
        if (!cancelled) setPermits(list);
      })
      .catch(() => {
        if (!cancelled) setFailed('common.loadError');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const set = (field: keyof UploadFormValues) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setValues((v) => ({
      ...v,
      [field]: value,
      // A new category needs a permit of that category.
      ...(field === 'category' ? { linkedRef: '' } : {}),
    }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };
  const errorText = (field: keyof UploadErrors) =>
    errors[field] && t(errors[field], { max: TITLE_MAX, mb: MAX_FILE_MB });

  function pick(next: File | undefined) {
    if (!next) return;
    setFile(next);
    setChecksum('');
    setErrors((errs) => ({ ...errs, file: undefined }));
    setValues((v) => (v.title.trim() ? v : { ...v, title: titleFromFile(next.name) }));
    void computeSha256(next).then((hash) => setChecksum(hash));
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (!saving) pick(e.dataTransfer.files[0]);
  }

  const selectedPermit = permits.find((p) => p.ref === values.linkedRef);
  const permitExpired = Boolean(selectedPermit?.expired);
  const duplicateDoc = checksum ? existingDocs.find((d) => d.checksumSha256 === checksum) : undefined;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateUpload(values, file, permitExpired);
    setErrors(found);
    if (Object.keys(found).length > 0 || !file || !values.category) return;
    setSaving(true);
    setFailed(null);
    try {
      const hash = checksum || (await computeSha256(file));
      const doc = await uploadPermitDocument(
        {
          category: values.category as UploadCategory,
          linkedRef: values.linkedRef,
          title: values.title.trim(),
          file,
          checksumSha256: hash,
          note: values.note.trim() || undefined,
          replacesId: replacesDoc?.id,
        },
        { actor },
      );
      onSaved(doc);
      onClose();
    } catch (err) {
      setFailed(UPLOAD_ERRORS[documentErrorCode(err) ?? ''] ?? 'common.saveError');
    } finally {
      setSaving(false);
    }
  }

  const permitOptions = permitsFor(permits, values.category).map((p) => ({
    value: p.ref,
    label: `${p.ref} (${p.note})`,
  }));

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('permitDocs.eyebrow')}
      title={replacesDoc ? t('permitDocs.replace.title', { ref: replacesDoc.docId }) : t('permitDocs.upload.title')}
      description={
        replacesDoc
          ? t('permitDocs.replace.description', { ref: replacesDoc.docId })
          : t('permitDocs.upload.description')
      }
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} leftIcon={<Icon name="download" />}>
          {t('permitDocs.upload.submit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t(failed)}</Callout>}
        {permitExpired && (
          <Callout tone="crit" title={t('permitDocs.br06.title')}>
            {t('permitDocs.br06.expiredBlocked', { date: selectedPermit?.expiryDate ?? '' })}
          </Callout>
        )}
        {duplicateDoc && (
          <Callout tone="warn" title={t('permitDocs.erp.duplicateTitle')}>
            {t('permitDocs.erp.duplicateWarning', { ref: duplicateDoc.docId })}
          </Callout>
        )}

        <FormSection number="01" title={t('permitDocs.upload.sectionDoc')}>
          <SelectField
            label={t('permitDocs.field.category')}
            options={UPLOAD_CATEGORIES.map((c) => ({ value: c, label: t(categoryKey(c)) }))}
            placeholder={t('permitDocs.upload.selectCategory')}
            value={values.category}
            onChange={set('category')}
            error={errorText('category')}
            disabled={Boolean(replacesDoc)}
            required
            autoFocus={!replacesDoc}
          />
          <SelectField
            label={t('permitDocs.field.linked')}
            options={permitOptions}
            placeholder={
              values.category ? t('permitDocs.upload.selectPermit') : t('permitDocs.upload.selectCategoryFirst')
            }
            value={values.linkedRef}
            onChange={set('linkedRef')}
            error={errorText('linkedRef')}
            disabled={!values.category || Boolean(replacesDoc)}
            hint={t('permitDocs.upload.linkHint')}
            required
          />
          <FullWidth>
            <TextField
              label={t('permitDocs.field.title')}
              value={values.title}
              onChange={set('title')}
              error={errorText('title')}
              maxLength={TITLE_MAX}
              required
            />
          </FullWidth>
        </FormSection>

        <FormSection number="02" title={t('permitDocs.upload.sectionFile')} columns={1}>
          <div>
            <label
              htmlFor={fileId}
              className={[styles.dropzone, dragging && styles.dropzoneActive, errors.file && styles.dropzoneInvalid]
                .filter(Boolean)
                .join(' ')}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <Icon name="file" size={26} />
              <span className={styles.dropzoneTitle}>
                {file ? t('permitDocs.upload.replaceFile') : t('permitDocs.upload.chooseFile')}
              </span>
              {file ? (
                <span className={styles.fileChosen}>
                  {file.name} ({formatFileSize(file.size)})
                </span>
              ) : (
                <span className={styles.dropzoneHint}>{t('permitDocs.upload.fileHint', { mb: MAX_FILE_MB })}</span>
              )}
              <input
                id={fileId}
                type="file"
                accept={ACCEPTED_FILES}
                className="sr-only"
                disabled={saving}
                aria-invalid={errors.file ? true : undefined}
                aria-describedby={errors.file ? `${fileId}-error` : undefined}
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  pick(e.target.files?.[0]);
                  e.target.value = ''; // allow picking the same file again after an error
                }}
              />
            </label>
            {errors.file && (
              <p id={`${fileId}-error`} className={styles.fileError} role="alert">
                {errorText('file')}
              </p>
            )}
          </div>
          <TextField label={t('permitDocs.field.note')} value={values.note} onChange={set('note')} maxLength={500} />
        </FormSection>

        <Callout tone="info" title={t('permitDocs.upload.retentionTitle')}>
          {t('permitDocs.upload.retentionText', { years: RETENTION_YEARS })}
        </Callout>
      </form>
    </Dialog>
  );
}
