'use client';

/**
 * FR-43 Export Sales - targeted revision request modal for dispatch/approval authority.
 *
 * Captures:
 *  1. Specific export documents Sales is permitted/required to fix or re-upload
 *     (pre-selecting any documents already marked DEFECTIVE, with optional per-doc notes)
 *  2. Specific order/shipment fields Sales is permitted to edit
 *  3. Required overall revision note explaining the requested corrections
 *
 * Distinct from full order cancellation/rejection under BR-09.
 */
import { useId, useState, type SubmitEvent } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { requestExportSaleRevision } from '../../api/export-sales.api';
import { NOTE_MAX } from '../../schemas/export-sales.schema';
import type { ExportDocType, ExportSaleItem, RevisionEditableField } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { REVISION_FIELD_OPTIONS, getDocVerificationStatus } from '../revision';
import {
  DOC_VERIFICATION_TONE,
  ITEM_DOC_TONE,
  docTypeKey,
  docVerificationKey,
  failureText,
  itemDocStatusKey,
} from '../status';

const FORM_ID = 'export-sale-revision-form';
const FIELD_GROUPS = ['order', 'buyer', 'valuation'] as const;

export function RevisionRequestDialog({
  item,
  onClose,
  onRequested,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onRequested: (updated: ExportSaleItem) => void;
}) {
  const t = useT();
  const noteId = useId();

  const [selectedDocs, setSelectedDocs] = useState<ExportDocType[]>(() =>
    item.documents.filter((doc) => getDocVerificationStatus(doc) === 'DEFECTIVE').map((doc) => doc.type),
  );

  const [docNotes, setDocNotes] = useState<Partial<Record<ExportDocType, string>>>(() => {
    const initial: Partial<Record<ExportDocType, string>> = {};
    for (const doc of item.documents) {
      if (doc.defectNote) initial[doc.type] = doc.defectNote;
    }
    return initial;
  });

  const [selectedFields, setSelectedFields] = useState<RevisionEditableField[]>([]);
  const [note, setNote] = useState('');
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleDoc(docType: ExportDocType) {
    setSelectionError(null);
    setSelectedDocs((prev) => (prev.includes(docType) ? prev.filter((d) => d !== docType) : [...prev, docType]));
  }

  function toggleField(field: RevisionEditableField) {
    setSelectionError(null);
    setSelectedFields((prev) => (prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]));
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanNote = note.trim();
    const missingItems = selectedDocs.length === 0 && selectedFields.length === 0;
    const missingNote = !cleanNote;
    const noteTooLong = cleanNote.length > NOTE_MAX;

    setSelectionError(missingItems ? t('exportSales.revisionValidationSelectOne') : null);
    setNoteError(
      missingNote
        ? t('exportSales.revisionValidationNoteRequired')
        : noteTooLong
          ? t('exportSales.validation.noteTooLong', { max: NOTE_MAX })
          : null,
    );

    if (missingItems || missingNote || noteTooLong) return;

    const scopedDocNotes: Partial<Record<ExportDocType, string>> = {};
    for (const docType of selectedDocs) {
      const value = docNotes[docType]?.trim();
      if (value) scopedDocNotes[docType] = value;
    }

    setSubmitting(true);
    setFailed(null);
    try {
      const updated = await requestExportSaleRevision(item.id, {
        note: cleanNote,
        allowedDocTypes: selectedDocs,
        allowedFields: selectedFields,
        docDefectNotes: Object.keys(scopedDocNotes).length > 0 ? scopedDocNotes : undefined,
      });
      onRequested(updated);
    } catch (err) {
      setFailed(failureText(err, t('common.saveError')));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      dismissible={!submitting}
      size="lg"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.revisionDialogTitle', { ref: item.reference })}
      description={t('exportSales.revisionDialogDesc')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={submitting}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={submitting}>
          {t('exportSales.sendForRevision')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={(e) => void handleSubmit(e)} noValidate className={styles.revisionForm}>
        {failed && <Callout tone="crit">{failed}</Callout>}
        {selectionError && (
          <div role="alert">
            <Callout tone="crit">{selectionError}</Callout>
          </div>
        )}

        <FormSection
          number="01"
          title={t('exportSales.revisionSectionDocs')}
          description={t('exportSales.revisionSectionDocsDesc')}
          columns={1}
        >
          <div className={styles.revisionChecklistGrid}>
            {item.documents.map((doc) => {
              const checked = selectedDocs.includes(doc.type);
              const verificationStatus = getDocVerificationStatus(doc);
              return (
                <div
                  key={doc.type}
                  className={`${styles.revisionDocItem} ${checked ? styles.revisionDocItemSelected : ''}`}
                >
                  <div className={styles.revisionDocTop}>
                    <Checkbox
                      label={t(docTypeKey(doc.type))}
                      description={doc.fileName ?? doc.issuedBy}
                      checked={checked}
                      disabled={submitting}
                      onChange={() => toggleDoc(doc.type)}
                    />
                    <div className={styles.revisionDocBadges}>
                      {doc.status === 'READY' ? (
                        <Badge tone={DOC_VERIFICATION_TONE[verificationStatus]}>
                          {t(docVerificationKey(verificationStatus))}
                        </Badge>
                      ) : (
                        <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
                      )}
                    </div>
                  </div>

                  {checked && (
                    <div className={styles.revisionDocNoteWrap}>
                      <TextField
                        label={t('exportSales.revisionDocNoteLabel')}
                        value={docNotes[doc.type] ?? ''}
                        onChange={(e) => setDocNotes((prev) => ({ ...prev, [doc.type]: e.target.value }))}
                        placeholder={t('exportSales.revisionDocNotePlaceholder')}
                        disabled={submitting}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </FormSection>

        <FormSection
          number="02"
          title={t('exportSales.revisionSectionFields')}
          description={t('exportSales.revisionSectionFieldsDesc')}
          columns={1}
        >
          <div className={styles.revisionFieldGroups}>
            {FIELD_GROUPS.map((group) => {
              const options = REVISION_FIELD_OPTIONS.filter((opt) => opt.group === group);
              return (
                <div key={group} className={styles.revisionFieldGroup}>
                  <p className={styles.revisionFieldGroupTitle}>{t(`exportSales.revisionFieldGroup.${group}`)}</p>
                  <div className={styles.revisionFieldGrid}>
                    {options.map((opt) => (
                      <Checkbox
                        key={opt.field}
                        label={t(opt.labelKey)}
                        checked={selectedFields.includes(opt.field)}
                        disabled={submitting}
                        onChange={() => toggleField(opt.field)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </FormSection>

        <FormSection number="03" title={t('exportSales.revisionSectionNote')} columns={1}>
          <div className={styles.textareaField}>
            <label htmlFor={noteId} className={styles.textareaLabel}>
              {t('exportSales.revisionNoteLabel')}
              <span className={styles.textareaRequired} aria-hidden="true">
                *
              </span>
            </label>
            <textarea
              id={noteId}
              rows={3}
              required
              disabled={submitting}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (noteError) setNoteError(null);
              }}
              placeholder={t('exportSales.revisionNotePlaceholder')}
              aria-invalid={noteError ? true : undefined}
              aria-describedby={noteError ? `${noteId}-error` : `${noteId}-hint`}
              className={`${styles.textareaInput} ${noteError ? styles.textareaInvalid : ''}`}
            />
            <span id={`${noteId}-hint`} className={styles.textareaHint}>
              {t('exportSales.revisionNoteHint')} ({note.trim().length} / {NOTE_MAX})
            </span>
            {noteError && (
              <span id={`${noteId}-error`} className={styles.textareaError} role="alert">
                {noteError}
              </span>
            )}
          </div>
        </FormSection>
      </form>
    </Dialog>
  );
}
