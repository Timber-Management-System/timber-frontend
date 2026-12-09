'use client';

/**
- FR-43 Export Sales - S-08.12 export document checklist with:
- - Clickable file pills opening inline DocumentPreviewDialog
- - Approver verification checkboxes & inline "Mark defective" note editor (`canVerify`)
- - Scoped Sales upload/replace/remove controls (`canUpload`, locked for untouched docs during revision)
- - Stacked mobile checklist cards at <= 640px
 */
import { Fragment, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Icon } from '@/shared/components/ui/Icon';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type {
  ExportDocType,
  ExportDocument,
  ExportDocumentVerificationInput,
  ExportSaleItem,
} from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { canEditDocument, getDocVerificationStatus, isInRevision } from '../revision';
import { DOC_VERIFICATION_TONE, ITEM_DOC_TONE, docTypeKey, docVerificationKey, itemDocStatusKey } from '../status';
import { DocumentChecklistMobile } from './DocumentChecklistMobile';

export type BusyDocState = {
  type: ExportDocType;
  action: 'upload' | 'remove' | 'verify';
} | null;

export function DocumentChecklistPanel({
  item,
  canUpload,
  canVerify,
  busyDoc,
  isActionBusy,
  onPreview,
  onTriggerUpload,
  onRemoveDocument,
  onVerifyDocument,
}: {
  item: ExportSaleItem;
  canUpload: boolean;
  canVerify: boolean;
  busyDoc: BusyDocState;
  isActionBusy: boolean;
  onPreview: (doc: ExportDocument) => void;
  onTriggerUpload: (docType: ExportDocType) => void;
  onRemoveDocument: (docType: ExportDocType) => void;
  onVerifyDocument?: (docType: ExportDocType, input: ExportDocumentVerificationInput) => Promise<void>;
}) {
  const t = useT();
  const [editingDefectFor, setEditingDefectFor] = useState<ExportDocType | null>(null);
  const [defectDraft, setDefectDraft] = useState('');
  const [defectError, setDefectError] = useState<string | null>(null);
  const [confirmRemoveFor, setConfirmRemoveFor] = useState<ExportDocType | null>(null);

  const inRevision = isInRevision(item);
  const allowedDocSet = new Set(item.revisionRequest?.allowedDocTypes ?? []);
  const mandatoryDocs = item.documents.filter((doc) => doc.requiredBeforeDispatch);
  const verifiedMandatoryCount = mandatoryDocs.filter(
    (doc) => doc.status === 'READY' && getDocVerificationStatus(doc) === 'VERIFIED',
  ).length;

  function openDefectEditor(doc: ExportDocument) {
    setEditingDefectFor(doc.type);
    setDefectDraft(doc.defectNote ?? '');
    setDefectError(null);
  }

  function closeDefectEditor() {
    setEditingDefectFor(null);
    setDefectDraft('');
    setDefectError(null);
  }

  function handleDefectDraftChange(value: string) {
    setDefectDraft(value);
    if (defectError) setDefectError(null);
  }

  async function saveDefect(docType: ExportDocType) {
    if (!onVerifyDocument) return;
    const clean = defectDraft.trim();
    if (!clean) {
      setDefectError(t('validation.required'));
      return;
    }
    await onVerifyDocument(docType, { status: 'DEFECTIVE', defectNote: clean });
    closeDefectEditor();
  }

  return (
    <section className={styles.panelCard} aria-labelledby="export-docs-heading">
      <div className={styles.panelHeaderRow}>
        <h3 id="export-docs-heading" className={styles.panelHeadingReset}>
          {t('exportSales.documentsHeading')}
        </h3>
        <span className={styles.panelCounter}>
          {t('exportSales.verifiedProgress', {
            verified: verifiedMandatoryCount,
            total: mandatoryDocs.length,
          })}
        </span>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.docTable}>
          <thead>
            <tr>
              <th scope="col">{t('exportSales.docCol.document')}</th>
              <th scope="col">{t('exportSales.docCol.number')}</th>
              <th scope="col">{t('exportSales.docCol.issuedBy')}</th>
              <th scope="col">{t('exportSales.docCol.file')}</th>
              <th scope="col">{t('exportSales.docCol.status')}</th>
            </tr>
          </thead>
          <tbody>
            {item.documents.map((doc) => {
              const verificationStatus = getDocVerificationStatus(doc);
              const isUploading = busyDoc?.type === doc.type && busyDoc.action === 'upload';
              const isRemoving = busyDoc?.type === doc.type && busyDoc.action === 'remove';
              const isVerifying = busyDoc?.type === doc.type && busyDoc.action === 'verify';
              const rowEditable = canUpload && canEditDocument(item, doc.type);
              const isRevisionTarget = inRevision && allowedDocSet.has(doc.type);
              const isLockedInRevision = canUpload && inRevision && !rowEditable;
              const isEditingDefect = editingDefectFor === doc.type;

              return (
                <Fragment key={doc.type}>
                  <tr
                    className={
                      verificationStatus === 'DEFECTIVE' || isRevisionTarget ? styles.docRowFlagged : undefined
                    }
                  >
                    <td>
                      <div className={styles.docTitleWrap}>
                        <span className={styles.docName}>{t(docTypeKey(doc.type))}</span>
                        {isRevisionTarget && (
                          <span className={styles.docTagRevision}>{t('exportSales.revisionRequiredTag')}</span>
                        )}
                      </div>
                      {doc.defectNote && (
                        <p className={styles.docDefectInline}>
                          <strong>{t('exportSales.defectNoteLabel')}:</strong> {doc.defectNote}
                        </p>
                      )}
                    </td>

                    <td className={styles.mono}>{doc.number ?? '—'}</td>
                    <td>{doc.issuedBy}</td>

                    <td>
                      {doc.fileName ? (
                        <div className={styles.fileCell}>
                          <button
                            type="button"
                            className={styles.fileButton}
                            title={t('exportSales.previewFileAction', { file: doc.fileName })}
                            onClick={() => onPreview(doc)}
                          >
                            <Icon name="eye" size={13} />
                            <span className={styles.fileButtonText}>{doc.fileName}</span>
                          </button>

                          {rowEditable && (
                            <span className={styles.fileActions}>
                              {confirmRemoveFor === doc.type ? (
                                <>
                                  <span className={styles.muted}>{t('exportSales.confirmRemovePrompt')}</span>
                                  <button
                                    type="button"
                                    className={styles.removeLink}
                                    onClick={() => {
                                      setConfirmRemoveFor(null);
                                      onRemoveDocument(doc.type);
                                    }}
                                    disabled={isActionBusy}
                                  >
                                    {isRemoving ? t('exportSales.removing') : t('exportSales.confirmRemove')}
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.uploadLink}
                                    onClick={() => setConfirmRemoveFor(null)}
                                    disabled={isActionBusy}
                                  >
                                    {t('common.cancel')}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className={styles.uploadLink}
                                    onClick={() => {
                                      setConfirmRemoveFor(null);
                                      onTriggerUpload(doc.type);
                                    }}
                                    disabled={isActionBusy}
                                  >
                                    {isUploading ? t('exportSales.uploading') : t('exportSales.replace')}
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.removeLink}
                                    onClick={() => setConfirmRemoveFor(doc.type)}
                                    disabled={isActionBusy}
                                  >
                                    {isRemoving ? t('exportSales.removing') : t('exportSales.remove')}
                                  </button>
                                </>
                              )}
                            </span>
                          )}

                          {isLockedInRevision && (
                            <span className={styles.lockedHint}>
                              <Icon name="lock" size={12} />
                              {t('exportSales.lockedDuringRevision')}
                            </span>
                          )}
                        </div>
                      ) : doc.afterLoading && !isRevisionTarget ? (
                        <span className={styles.muted}>{t('exportSales.afterLoading')}</span>
                      ) : rowEditable ? (
                        <button
                          type="button"
                          className={styles.uploadLink}
                          onClick={() => onTriggerUpload(doc.type)}
                          disabled={isActionBusy}
                        >
                          {isUploading ? t('exportSales.uploading') : t('exportSales.upload')}
                        </button>
                      ) : isLockedInRevision ? (
                        <span className={styles.lockedHint}>
                          <Icon name="lock" size={12} />
                          {t('exportSales.lockedDuringRevision')}
                        </span>
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>

                    <td>
                      <div className={styles.statusCell}>
                        {doc.status === 'READY' ? (
                          <Badge tone={DOC_VERIFICATION_TONE[verificationStatus]}>
                            {t(docVerificationKey(verificationStatus))}
                          </Badge>
                        ) : (
                          <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
                        )}

                        {canVerify && onVerifyDocument && doc.status === 'READY' && (
                          <div className={styles.verifyControls}>
                            <Checkbox
                              className={styles.verifyCheckbox}
                              label={t('exportSales.markVerified')}
                              checked={verificationStatus === 'VERIFIED'}
                              disabled={isActionBusy}
                              onChange={(e) => {
                                if (isEditingDefect) closeDefectEditor();
                                void onVerifyDocument(doc.type, {
                                  status: e.target.checked ? 'VERIFIED' : 'UNVERIFIED',
                                });
                              }}
                            />
                            <button
                              type="button"
                              className={styles.defectLink}
                              disabled={isActionBusy}
                              onClick={() => (isEditingDefect ? closeDefectEditor() : openDefectEditor(doc))}
                            >
                              {isVerifying
                                ? t('common.saving')
                                : verificationStatus === 'DEFECTIVE'
                                  ? t('exportSales.editDefect')
                                  : t('exportSales.markDefective')}
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>

                  {isEditingDefect && canVerify && onVerifyDocument && (
                    <tr className={styles.defectEditorRow}>
                      <td colSpan={5}>
                        <div className={styles.defectEditorBox}>
                          <TextField
                            label={t('exportSales.defectNoteField', { doc: t(docTypeKey(doc.type)) })}
                            value={defectDraft}
                            onChange={(e) => handleDefectDraftChange(e.target.value)}
                            error={defectError ?? undefined}
                            placeholder={t('exportSales.defectNotePlaceholder')}
                            required
                            autoFocus
                          />
                          <div className={styles.defectEditorActions}>
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={closeDefectEditor}
                              disabled={isActionBusy}
                            >
                              {t('common.cancel')}
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              onClick={() => void saveDefect(doc.type)}
                              loading={isVerifying}
                              disabled={isActionBusy && !isVerifying}
                            >
                              {t('exportSales.saveDefect')}
                            </Button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <DocumentChecklistMobile
        item={item}
        canUpload={canUpload}
        canVerify={canVerify}
        busyDoc={busyDoc}
        isActionBusy={isActionBusy}
        editingDefectFor={editingDefectFor}
        defectDraft={defectDraft}
        defectError={defectError}
        confirmRemoveFor={confirmRemoveFor}
        onSetConfirmRemoveFor={setConfirmRemoveFor}
        onDefectDraftChange={handleDefectDraftChange}
        onOpenDefectEditor={openDefectEditor}
        onCloseDefectEditor={closeDefectEditor}
        onSaveDefect={saveDefect}
        onPreview={onPreview}
        onTriggerUpload={onTriggerUpload}
        onRemoveDocument={onRemoveDocument}
        onVerifyDocument={onVerifyDocument}
      />
    </section>
  );
}