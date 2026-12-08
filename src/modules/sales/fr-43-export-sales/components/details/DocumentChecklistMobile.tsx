'use client';

/** FR-43 Export Sales - stacked mobile document checklist cards (<= 640px) with full RBAC & verification parity. */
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
import type { BusyDocState } from './DocumentChecklistPanel';
import mobileStyles from './DocumentChecklistMobile.module.css';

export function DocumentChecklistMobile({
  item,
  canUpload,
  canVerify,
  busyDoc,
  isActionBusy,
  editingDefectFor,
  defectDraft,
  defectError,
  confirmRemoveFor,
  onSetConfirmRemoveFor,
  onDefectDraftChange,
  onOpenDefectEditor,
  onCloseDefectEditor,
  onSaveDefect,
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
  editingDefectFor: ExportDocType | null;
  defectDraft: string;
  defectError: string | null;
  confirmRemoveFor: ExportDocType | null;
  onSetConfirmRemoveFor: (docType: ExportDocType | null) => void;
  onDefectDraftChange: (value: string) => void;
  onOpenDefectEditor: (doc: ExportDocument) => void;
  onCloseDefectEditor: () => void;
  onSaveDefect: (docType: ExportDocType) => Promise<void>;
  onPreview: (doc: ExportDocument) => void;
  onTriggerUpload: (docType: ExportDocType) => void;
  onRemoveDocument: (docType: ExportDocType) => void;
  onVerifyDocument?: (docType: ExportDocType, input: ExportDocumentVerificationInput) => Promise<void>;
}) {
  const t = useT();
  const inRevision = isInRevision(item);
  const allowedDocSet = new Set(item.revisionRequest?.allowedDocTypes ?? []);

  return (
    <ul className={mobileStyles.mobileDocList} aria-label={t('exportSales.documentsHeading')}>
      {item.documents.map((doc) => {
        const verificationStatus = getDocVerificationStatus(doc);
        const isUploading = busyDoc?.type === doc.type && busyDoc.action === 'upload';
        const isRemoving = busyDoc?.type === doc.type && busyDoc.action === 'remove';
        const isVerifying = busyDoc?.type === doc.type && busyDoc.action === 'verify';
        const rowEditable = canUpload && canEditDocument(item, doc.type);
        const isRevisionTarget = inRevision && allowedDocSet.has(doc.type);
        const isLockedInRevision = canUpload && inRevision && !rowEditable;
        const isEditingDefect = editingDefectFor === doc.type;
        const isFlagged = verificationStatus === 'DEFECTIVE' || isRevisionTarget;

        return (
          <li
            key={doc.type}
            className={`${mobileStyles.mobileDocCard} ${isFlagged ? mobileStyles.mobileDocFlagged : ''}`}
          >
            {/* Header: Document title + status badge */}
            <div className={mobileStyles.docHeader}>
              <div className={mobileStyles.docTitleGroup}>
                <span className={mobileStyles.docTitle}>{t(docTypeKey(doc.type))}</span>
                {isRevisionTarget && (
                  <span className={styles.docTagRevision}>{t('exportSales.revisionRequiredTag')}</span>
                )}
              </div>

              {doc.status === 'READY' ? (
                <Badge tone={DOC_VERIFICATION_TONE[verificationStatus]}>
                  {t(docVerificationKey(verificationStatus))}
                </Badge>
              ) : (
                <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
              )}
            </div>

            {/* Metadata: Document number + Issued by */}
            <div className={mobileStyles.docMeta}>
              <span className={styles.mono}>{doc.number ?? '—'}</span>
              <span aria-hidden="true">·</span>
              <span>{doc.issuedBy}</span>
            </div>

            {doc.defectNote && (
              <p className={styles.docDefectInline}>
                <strong>{t('exportSales.defectNoteLabel')}:</strong> {doc.defectNote}
              </p>
            )}

            {/* File preview & Sales upload/replace/remove actions (shared <Button size="sm">) */}
            <div className={mobileStyles.docActionsRow}>
              {doc.fileName ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Icon name="eye" size={14} />}
                    className={mobileStyles.previewBtn}
                    title={t('exportSales.previewFileAction', { file: doc.fileName })}
                    onClick={() => onPreview(doc)}
                  >
                    <span className={mobileStyles.previewBtnText}>{doc.fileName}</span>
                  </Button>

                  {rowEditable &&
                    (confirmRemoveFor === doc.type ? (
                      <div className={mobileStyles.confirmRemoveWrap}>
                        <span className={styles.muted}>{t('exportSales.confirmRemovePrompt')}</span>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={isRemoving}
                          disabled={isActionBusy && !isRemoving}
                          onClick={() => {
                            onSetConfirmRemoveFor(null);
                            onRemoveDocument(doc.type);
                          }}
                        >
                          {t('exportSales.confirmRemove')}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isActionBusy}
                          onClick={() => onSetConfirmRemoveFor(null)}
                        >
                          {t('common.cancel')}
                        </Button>
                      </div>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={isUploading}
                          disabled={isActionBusy && !isUploading}
                          onClick={() => {
                            onSetConfirmRemoveFor(null);
                            onTriggerUpload(doc.type);
                          }}
                        >
                          {t('exportSales.replace')}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={isRemoving}
                          disabled={isActionBusy && !isRemoving}
                          onClick={() => onSetConfirmRemoveFor(doc.type)}
                        >
                          {t('exportSales.remove')}
                        </Button>
                      </>
                    ))}

                  {isLockedInRevision && (
                    <span className={styles.lockedHint}>
                      <Icon name="lock" size={12} />
                      {t('exportSales.lockedDuringRevision')}
                    </span>
                  )}
                </>
              ) : doc.afterLoading && !isRevisionTarget ? (
                <span className={styles.muted}>{t('exportSales.afterLoading')}</span>
              ) : rowEditable ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={isUploading}
                  disabled={isActionBusy && !isUploading}
                  onClick={() => onTriggerUpload(doc.type)}
                >
                  {t('exportSales.upload')}
                </Button>
              ) : isLockedInRevision ? (
                <span className={styles.lockedHint}>
                  <Icon name="lock" size={12} />
                  {t('exportSales.lockedDuringRevision')}
                </span>
              ) : (
                <span className={styles.muted}>—</span>
              )}
            </div>

            {/* Approver verification controls */}
            {canVerify && onVerifyDocument && doc.status === 'READY' && (
              <div className={mobileStyles.verifyBar}>
                <Checkbox
                  className={styles.verifyCheckbox}
                  label={t('exportSales.markVerified')}
                  checked={verificationStatus === 'VERIFIED'}
                  disabled={isActionBusy}
                  onChange={(e) => {
                    if (isEditingDefect) onCloseDefectEditor();
                    void onVerifyDocument(doc.type, {
                      status: e.target.checked ? 'VERIFIED' : 'UNVERIFIED',
                    });
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isActionBusy}
                  onClick={() => (isEditingDefect ? onCloseDefectEditor() : onOpenDefectEditor(doc))}
                >
                  {isVerifying
                    ? t('common.saving')
                    : verificationStatus === 'DEFECTIVE'
                      ? t('exportSales.editDefect')
                      : t('exportSales.markDefective')}
                </Button>
              </div>
            )}

            {/* Inline defect note editor */}
            {isEditingDefect && canVerify && onVerifyDocument && (
              <div className={mobileStyles.defectEditor}>
                <TextField
                  label={t('exportSales.defectNoteField', { doc: t(docTypeKey(doc.type)) })}
                  value={defectDraft}
                  onChange={(e) => onDefectDraftChange(e.target.value)}
                  error={defectError ?? undefined}
                  placeholder={t('exportSales.defectNotePlaceholder')}
                  required
                  autoFocus
                />
                <div className={mobileStyles.defectActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={onCloseDefectEditor}
                    disabled={isActionBusy}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => void onSaveDefect(doc.type)}
                    loading={isVerifying}
                    disabled={isActionBusy && !isVerifying}
                  >
                    {t('exportSales.saveDefect')}
                  </Button>
                </div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}