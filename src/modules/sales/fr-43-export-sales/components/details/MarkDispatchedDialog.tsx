'use client';

/**
 * FR-43 Export Sales - physical dispatch confirmation modal for Transport authority.
 *
 * Transitions a DOCS_READY order to DISPATCHED with a validated dispatch date
 * (>= orderDate) and an optional handover/vehicle/seal note.
 */
import { useState, type SubmitEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { NOTE_MAX, isoDateOffset } from '../../schemas/export-sales.schema';
import type { ExportSaleDispatchInput, ExportSaleItem } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { failureText, formatMoney, isDispatchable } from '../status';

const FORM_ID = 'export-sale-mark-dispatched-form';

export function MarkDispatchedDialog({
  item,
  onClose,
  onConfirm,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onConfirm: (input: ExportSaleDispatchInput) => Promise<void>;
}) {
  const t = useT();
  const locale = useLocale();
  const minDispatchDate = item.orderDate ? item.orderDate.slice(0, 10) : undefined;
  const today = isoDateOffset(0);
  const defaultDate = minDispatchDate && today < minDispatchDate ? minDispatchDate : today;

  const [dispatchDate, setDispatchDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dispatchable = isDispatchable(item.orderStatus);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dispatchable || submitting) return;

    const cleanDate = dispatchDate.trim();
    const cleanNote = note.trim();

    let nextDateError: string | null = null;
    if (!cleanDate) {
      nextDateError = t('validation.required');
    } else if (minDispatchDate && cleanDate < minDispatchDate) {
      nextDateError = t('exportSales.validation.dispatchBeforeOrder');
    }

    const nextNoteError =
      cleanNote.length > NOTE_MAX ? t('exportSales.validation.noteTooLong', { max: NOTE_MAX }) : null;

    setDateError(nextDateError);
    setNoteError(nextNoteError);
    if (nextDateError || nextNoteError) return;

    setSubmitting(true);
    setFailed(null);
    try {
      await onConfirm({
        dispatchDate: cleanDate,
        note: cleanNote || undefined,
      });
      onClose();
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
      size="md"
      bodyTone="sections"
      eyebrow={t('exportSales.eyebrow')}
      title={t('exportSales.dispatchDialogTitle', { ref: item.reference })}
      description={t('exportSales.dispatchDialogText')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={submitting}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={submitting} disabled={!dispatchable}>
          {t('exportSales.markAsDispatched')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={(e) => void handleSubmit(e)} noValidate className={styles.releaseBody}>
        {failed && (
          <div role="alert">
            <Callout tone="crit">{failed}</Callout>
          </div>
        )}

        <section className={styles.panelCard} aria-labelledby="dispatch-shipment-heading">
          <h3 id="dispatch-shipment-heading" className={styles.panelHeading}>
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
              <dt>{t('exportSales.field.container')}</dt>
              <dd>{item.container || '-'}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.orderDate')}</dt>
              <dd>{item.orderDate ? formatDate(item.orderDate, locale) : '-'}</dd>
            </div>
            <div>
              <dt>{t('exportSales.field.etd')}</dt>
              <dd>{item.etd ? formatDate(item.etd, locale) : '-'}</dd>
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
          </dl>
        </section>

        <TextField
          label={t('exportSales.field.dispatchDate')}
          type="date"
          min={minDispatchDate}
          value={dispatchDate}
          onChange={(e) => {
            setDispatchDate(e.target.value);
            if (dateError) setDateError(null);
          }}
          error={dateError ?? undefined}
          required
          disabled={submitting}
          autoFocus
        />

        <TextField
          label={t('exportSales.dispatchNoteLabel')}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            if (noteError) setNoteError(null);
          }}
          placeholder={t('exportSales.dispatchNotePlaceholder')}
          error={noteError ?? undefined}
          hint={`${t('exportSales.reasonOptional')} (${note.trim().length} / ${NOTE_MAX})`}
          disabled={submitting}
        />
      </form>
    </Dialog>
  );
}
