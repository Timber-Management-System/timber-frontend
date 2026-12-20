'use client';

/**
 * FR-43 Export Sales - dispatch release confirmation modal (BR-12 happy path).
 *
 * Replaces the generic ConfirmDialog on the approve/release path so the approving
 * authority reviews a concise shipment snapshot and the verified BR-12 document
 * checklist summary right before releasing the order to DOCS_READY.
 */
import { useState, type SubmitEvent } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { NOTE_MAX } from '../../schemas/export-sales.schema';
import type { ExportSaleItem } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { getDocVerificationStatus, isReadyForDispatchRelease } from '../revision';
import {
  DOC_VERIFICATION_TONE,
  docTypeKey,
  docVerificationKey,
  failureText,
  formatMoney,
  ITEM_DOC_TONE,
  itemDocStatusKey,
} from '../status';

const FORM_ID = 'export-sale-dispatch-release-form';

export function DispatchReleaseDialog({
  item,
  onClose,
  onConfirm,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const t = useT();
  const locale = useLocale();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const readyForRelease = isReadyForDispatchRelease(item);
  const mandatoryDocs = item.documents.filter((doc) => doc.requiredBeforeDispatch);
  const verifiedMandatory = mandatoryDocs.filter(
    (doc) => doc.status === 'READY' && getDocVerificationStatus(doc) === 'VERIFIED',
  ).length;

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!readyForRelease || submitting) return;

    const cleanReason = reason.trim();
    if (cleanReason.length > NOTE_MAX) {
      setError(t('exportSales.validation.noteTooLong', { max: NOTE_MAX }));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(cleanReason);
      onClose();
    } catch (err) {
      setError(failureText(err, t('common.saveError')));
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
      size="md"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.approveTitle', { ref: item.reference })}
      description={t('exportSales.approveText')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={submitting}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={submitting} disabled={!readyForRelease}>
          {t('exportSales.releaseForDispatch')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={(e) => void handleSubmit(e)} noValidate className={styles.releaseBody}>
        {!readyForRelease && <Callout tone="crit">{t('exportSales.releaseNotReady')}</Callout>}
        {error && (
          <div role="alert">
            <Callout tone="crit">{error}</Callout>
          </div>
        )}

        {/* Shipment snapshot */}
        <section className={styles.panelCard} aria-labelledby="release-shipment-heading">
          <h3 id="release-shipment-heading" className={styles.panelHeading}>
            {t('exportSales.releaseShipmentHeading')}
          </h3>
          <dl className={styles.releaseSummaryGrid}>
            <div>
              <dt>{t('exportSales.field.customerName')}</dt>
              <dd>{item.customerName}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.destinationCountry')}</dt>
              <dd>{[item.destinationCountry, item.incoterm].filter(Boolean).join(' · ') || '-'}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.volume')}</dt>
              <dd>
                {item.volumeM3 !== undefined
                  ? `${item.volumeM3.toFixed(2)} m³ ${item.speciesGrade}`.trim()
                  : item.speciesGrade || '-'}
              </dd>
            </div>
            <div>
              <dt>{t('exportSales.field.contractValue')}</dt>
              <dd>{item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : '-'}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.etd')}</dt>
              <dd>{item.etd ? formatDate(item.etd, locale) : '-'}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.container')}</dt>
              <dd>{item.container || '-'}</dd>
            </div>
          </dl>
        </section>

        {/* Verified BR-12 document checklist summary */}
        <section className={styles.panelCard} aria-labelledby="release-checklist-heading">
          <div className={styles.panelHeaderRow}>
            <h3 id="release-checklist-heading" className={styles.panelHeadingReset}>
              {t('exportSales.releaseChecklistHeading')}
            </h3>
            <span className={styles.panelCounter}>
              {t('exportSales.verifiedProgress', {
                verified: verifiedMandatory,
                total: mandatoryDocs.length,
              })}
            </span>
          </div>

          <ul className={styles.releaseChecklist}>
            {item.documents.map((doc) => {
              const verificationStatus = getDocVerificationStatus(doc);
              const isVerified = doc.status === 'READY' && verificationStatus === 'VERIFIED';
              return (
                <li key={doc.type} className={styles.releaseDocRow}>
                  <span
                    className={isVerified ? styles.releaseDocIconOk : styles.releaseDocIconMuted}
                    aria-hidden="true"
                  >
                    <Icon name={isVerified ? 'check' : 'file'} size={15} />
                  </span>
                  <div className={styles.releaseDocInfo}>
                    <span className={styles.releaseDocName}>
                      {t(docTypeKey(doc.type))}
                      <span className={styles.releaseDocScope}>
                        {doc.requiredBeforeDispatch
                          ? t('exportSales.docMandatoryTag')
                          : t('exportSales.docOptionalTag')}
                      </span>
                    </span>
                    <span className={styles.releaseDocMeta}>
                      {[doc.number, doc.fileName].filter(Boolean).join(' · ') ||
                        (doc.afterLoading ? t('exportSales.afterLoading') : doc.issuedBy)}
                    </span>
                  </div>
                  {doc.status === 'READY' ? (
                    <Badge tone={DOC_VERIFICATION_TONE[verificationStatus]}>
                      {t(docVerificationKey(verificationStatus))}
                    </Badge>
                  ) : (
                    <Badge tone={ITEM_DOC_TONE[doc.status]}>{t(itemDocStatusKey(doc.status))}</Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <TextField
          label={t('exportSales.field.decisionReason')}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError(null);
          }}
          hint={`${t('exportSales.reasonOptional')} (${reason.trim().length} / ${NOTE_MAX})`}
          disabled={submitting}
        />
      </form>
    </Dialog>
  );
}
