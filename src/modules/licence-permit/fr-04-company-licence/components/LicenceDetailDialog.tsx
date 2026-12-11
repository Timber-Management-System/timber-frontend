'use client';

import { useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { Tabs } from '@/shared/components/ui/Tabs';
import { formatDate, formatDateTime, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { documentProblem } from '../api/companyLicenceApi';
import type { SaveResult } from '../hooks/useCompanyLicences';
import type { CompanyLicence } from '../types/companyLicence';

import styles from './CompanyLicence.module.css';
import { LicenceStatusBadge, daysLeftText } from './LicenceStatusBadge';

type Tab = 'details' | 'documents' | 'history';

/** One licence: details, supporting documents (upload) and the change history (BR-09). */
export function LicenceDetailDialog({
  licence,
  canEdit,
  onClose,
  onCorrect,
  onRenew,
  onUpload,
}: {
  licence: CompanyLicence;
  canEdit: boolean;
  onClose: () => void;
  onCorrect: () => void;
  onRenew: () => void;
  onUpload: (file: File) => Promise<SaveResult>;
}) {
  const t = useT();
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>('details');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setUploaded(null);
    const problem = documentProblem(file);
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError(null);
    setUploading(true);
    const result = await onUpload(file);
    setUploading(false);
    if (result.ok) setUploaded(file.name);
    else setUploadError(result.errorKey);
    if (input.current) input.current.value = '';
  }

  const fieldLabel = (field: string) =>
    t(
      `licences.field.${field === 'licenceNumber' ? 'number' : field === 'licenceType' ? 'type' : field === 'issuingAuthority' ? 'authority' : field === 'issueDate' ? 'issued' : field === 'expiryDate' ? 'expires' : 'remarks'}`,
    );
  const fieldValue = (field: string, value: string) =>
    field === 'issueDate' || field === 'expiryDate'
      ? formatDate(value, locale)
      : field === 'licenceType'
        ? t(`licences.type.${value}`)
        : value || '-';

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('licences.title')}
      title={licence.licenceNumber}
      description={t(`licences.type.${licence.licenceType}`)}
      size="lg"
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('ui.close')}
        </Button>
      }
      footer={
        canEdit && (
          <>
            <Button variant="secondary" leftIcon={<Icon name="edit" />} onClick={onCorrect}>
              {t('licences.action.correct')}
            </Button>
            <Button leftIcon={<Icon name="refresh" />} onClick={onRenew}>
              {t('licences.action.renew')}
            </Button>
          </>
        )
      }
    >
      <div className={styles.detailHead}>
        <LicenceStatusBadge licence={licence} />
        <span className={styles.muted}>{daysLeftText(t, licence)}</span>
      </div>
      {licence.status === 'expired' && <Callout tone="crit">{t('licences.br06Expired')}</Callout>}
      {licence.status === 'expiring-soon' && <Callout tone="warn">{t('licences.renewSoon')}</Callout>}

      <Tabs<Tab>
        label={t('ui.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'details', label: t('licences.tab.details') },
          { id: 'documents', label: t('licences.tab.documents'), count: licence.documents.length },
          { id: 'history', label: t('licences.tab.history'), count: licence.history.length },
        ]}
      />

      {tab === 'details' && (
        <DetailList
          columns={2}
          items={[
            { label: t('licences.field.number'), value: <span className={styles.mono}>{licence.licenceNumber}</span> },
            { label: t('licences.field.type'), value: t(`licences.type.${licence.licenceType}`) },
            { label: t('licences.field.authority'), value: licence.issuingAuthority },
            { label: t('licences.field.issued'), value: formatDate(licence.issueDate, locale) },
            { label: t('licences.field.expires'), value: formatDate(licence.expiryDate, locale) },
            { label: t('licences.field.updated'), value: formatDateTime(licence.updatedAt, locale) },
            { label: t('licences.field.remarks'), value: licence.remarks || '-' },
          ]}
        />
      )}

      {tab === 'documents' && (
        <div className={styles.stack}>
          {uploadError && <Callout tone="crit">{t(uploadError)}</Callout>}
          {uploaded && <Callout tone="ok">{t('licences.uploaded', { file: uploaded })}</Callout>}
          {licence.documents.length === 0 ? (
            <p className={styles.muted}>{t('licences.noDocuments')}</p>
          ) : (
            <ul className={styles.docs}>
              {licence.documents.map((doc) => (
                <li key={doc.id}>
                  <Icon name="file" />
                  <span>
                    <strong>{doc.fileName}</strong>
                    <small>
                      {t('licences.docMeta', {
                        size: formatNumber(doc.sizeBytes / 1024, locale, 0),
                        by: doc.uploadedBy,
                        date: formatDateTime(doc.uploadedAt, locale),
                      })}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canEdit && (
            <div>
              <input
                ref={input}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                className="sr-only"
                id="licence-upload"
                onChange={(e) => void pick(e.target.files?.[0])}
              />
              <Button
                variant="secondary"
                leftIcon={<Icon name="plus" />}
                loading={uploading}
                onClick={() => input.current?.click()}
              >
                {t('licences.action.upload')}
              </Button>
              <p className={styles.muted}>{t('licences.uploadHint')}</p>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <ol className={styles.history}>
          {licence.history.map((change, i) => (
            <li key={`${change.at}-${i}`}>
              <div className={styles.historyHead}>
                <Badge tone={change.kind === 'RENEWED' ? 'ok' : change.kind === 'CORRECTED' ? 'warn' : 'neutral'}>
                  {t(`licences.change.${change.kind}`)}
                </Badge>
                <span className={styles.muted}>
                  {t('licences.changeBy', { by: change.by, date: formatDateTime(change.at, locale) })}
                </span>
              </div>
              {change.reason && <p>{change.reason}</p>}
              {change.fileName && <p>{change.fileName}</p>}
              {change.changes && (
                <ul className={styles.changes}>
                  {change.changes.map((c) => (
                    <li key={c.field}>
                      {t('licences.changeLine', {
                        field: fieldLabel(c.field),
                        from: fieldValue(c.field, c.from),
                        to: fieldValue(c.field, c.to),
                      })}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </Dialog>
  );
}
