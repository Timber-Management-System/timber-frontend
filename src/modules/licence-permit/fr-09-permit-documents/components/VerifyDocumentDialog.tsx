'use client';

/**
 * ERP Compliance Verification Sign-off Dialog:
 * Requires all 3 compliance checks to be confirmed before locking the document in the BR-09 archive.
 */
import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { PermitDocument } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';

export function VerifyDocumentDialog({
  doc,
  retentionYears,
  onClose,
  onConfirm,
}: {
  doc: PermitDocument;
  retentionYears: number;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const t = useT();
  const formId = useId();
  const [checks, setChecks] = useState({ seal: false, dates: false, legible: false });
  const [reason, setReason] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const allChecked = checks.seal && checks.dates && checks.legible;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!allChecked || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      eyebrow={t('permitDocs.eyebrow')}
      title={t('permitDocs.verifyTitle', { ref: doc.docId })}
      description={t('permitDocs.verifyText', { years: retentionYears })}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={busy} disabled={!allChecked}>
          {t('permitDocs.verify')}
        </Button>
      }
    >
      <form id={formId} onSubmit={onSubmit} className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}

        <fieldset className={styles.checklist}>
          <legend>{t('permitDocs.erp.checklistTitle')}</legend>
          <Checkbox
            label={t('permitDocs.erp.checkSeal')}
            checked={checks.seal}
            onChange={(e) => setChecks((c) => ({ ...c, seal: e.target.checked }))}
          />
          <Checkbox
            label={t('permitDocs.erp.checkDates')}
            checked={checks.dates}
            onChange={(e) => setChecks((c) => ({ ...c, dates: e.target.checked }))}
          />
          <Checkbox
            label={t('permitDocs.erp.checkLegible')}
            checked={checks.legible}
            onChange={(e) => setChecks((c) => ({ ...c, legible: e.target.checked }))}
          />
        </fieldset>

        <TextField
          label={t('permitDocs.field.decisionReason')}
          hint={t('permitDocs.reasonOptional')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </form>
    </Dialog>
  );
}
